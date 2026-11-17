import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { OrderStatus } from '../../../../generated/prisma/client.js';
import {
  autoCancelReason,
  DEFAULT_SLA,
} from '../../../shared/orders/order-sla.js';
import {
  buyerCancelText,
  type BuyerCancelReason,
} from '../../../shared/orders/cancel-reasons.js';
import { MessageService } from '../../../shared/messages/index.js';
import { CartRepository } from '../../../shared/repositories/cart.repository.js';
import { OrderRepository } from '../../../shared/repositories/order.repository.js';
import { UserRepository } from '../../../shared/repositories/user.repository.js';
import { MailService } from '../../../shared/services/mail.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { PaymentRefundService } from '../payment/payment-refund.service.js';
import { RiskService } from '../../finance-analytics/risk/risk.service.js';
import {
  CreateOrderDto,
  ManageOrderQueryDto,
  UpdateOrderStatusDto,
} from './dto/order.dto.js';
import { lineAmount } from '../../../shared/utils/money.js';
import { OrderCheckoutRepository } from '../../../shared/repositories/order-checkout.repository.js';
import { OrderStatusRepository } from '../../../shared/repositories/order-status.repository.js';
import { WalletRevenueService } from '../../finance-analytics/finance/wallet-revenue.service.js';

interface OrderWithSnapshots {
  id: number;
  userId: number;
  snapshots: Array<{
    productName: string;
    skuValue: string;
    quantity: number;
    price: number;
  }>;
}

const STATUS_LABELS: Record<string, { label: string; note: string }> = {
  PENDING_CONFIRMATION: {
    label: 'Chờ xác nhận',
    note: 'Người bán đang xác nhận đơn hàng của bạn.',
  },
  PENDING_PICKUP: {
    label: 'Chờ lấy hàng',
    note: 'Đơn hàng đã được xác nhận và đang chuẩn bị bàn giao.',
  },
  PENDING_DELIVERY: {
    label: 'Đang giao',
    note: 'Đơn hàng đang trên đường giao đến bạn.',
  },
  DELIVERED: {
    label: 'Đã giao',
    note: 'Đơn hàng đã giao thành công. Cảm ơn bạn đã mua sắm!',
  },
  RETURNED: { label: 'Đã trả hàng', note: 'Đơn hàng đã được hoàn trả.' },
  CANCELLED: { label: 'Đã hủy', note: 'Đơn hàng đã bị hủy.' },
  DELIVERY_FAILED: {
    label: 'Giao thất bại',
    note: 'Đơn vị vận chuyển chưa giao được hàng. Shop sẽ liên hệ giao lại hoặc hàng được hoàn về.',
  },
};

@Injectable()
export class OrderService {
  constructor(
    private readonly orderRepository: OrderRepository,
    private readonly checkout: OrderCheckoutRepository,
    private readonly statuses: OrderStatusRepository,
    private readonly userRepository: UserRepository,
    private readonly mailService: MailService,
    private readonly messageService: MessageService,
    private readonly revenue: WalletRevenueService,
    private readonly notificationService: NotificationService,
    private readonly paymentRefunds: PaymentRefundService,
    private readonly riskService: RiskService,
    private readonly cartRepository: CartRepository,
  ) {}

  async findAll(userId: number, status?: string) {
    return this.orderRepository.findByUserId(userId, status);
  }

  async findOne(id: number, userId: number) {
    const order = await this.orderRepository.findByIdForUser(id, userId);
    if (!order) {
      throw new NotFoundException(this.messageService.t('orderNotFound'));
    }
    return order;
  }

  /** Danh sách đơn cho seller/admin (đơn chứa sản phẩm của shop). */
  findAllManage(userId: number, roleName: string) {
    return this.orderRepository.findAllManage(userId, roleName);
  }

  searchManage(userId: number, roleName: string, query: ManageOrderQueryDto) {
    return this.orderRepository.searchManage(userId, roleName, {
      status: query.status,
      q: query.q,
      shopId: query.shopId,
      paymentMethod: query.paymentMethod,
      // Ngày lọc theo giờ Việt Nam (UTC+7), lấy trọn ngày kết thúc.
      from: query.from
        ? new Date(`${query.from}T00:00:00.000+07:00`)
        : undefined,
      to: query.to ? new Date(`${query.to}T23:59:59.999+07:00`) : undefined,
      page: query.page,
      limit: query.limit,
    });
  }

  async findOneManage(id: number, userId: number, roleName: string) {
    const order = await this.orderRepository.findOneManage(
      id,
      userId,
      roleName,
    );
    if (!order) {
      throw new NotFoundException(this.messageService.t('orderNotFound'));
    }
    return order;
  }

  async updateStatus(
    id: number,
    dto: UpdateOrderStatusDto,
    userId: number,
    roleName: string,
  ) {
    // GĐ8: đơn đã có yêu cầu trả một phần thì không trả cả đơn theo luồng cũ (tránh hoàn tiền hai lần).
    if (
      dto.status === 'RETURNED' &&
      (await this.orderRepository.hasPartialReturn(id))
    ) {
      throw new BadRequestException(
        'Đơn đang/đã trả hàng một phần. Xử lý trong mục Trả hàng của đơn.',
      );
    }
    const updated = await this.statuses.updateStatus(
      id,
      dto.status,
      userId,
      roleName,
      dto.reason,
      dto.note,
    );
    await this.afterStatusChange(updated, dto.status);
    return updated;
  }

  /**
   * GĐ3: đổi trạng thái đơn theo hành trình vận đơn (webhook hãng mô phỏng / shop tự giao báo).
   * Cùng tác động phụ như đổi tay: ghi doanh thu khi giao xong, yêu cầu hoàn tiền khi hủy, thông báo người mua.
   */
  async applyCarrierStatus(
    orderId: number,
    status: 'PENDING_DELIVERY' | 'DELIVERED' | 'DELIVERY_FAILED' | 'CANCELLED',
    expectedFrom: OrderStatus,
    reason: string,
  ) {
    const updated = await this.statuses.updateStatus(
      orderId,
      status,
      0,
      'COURIER',
      reason,
      undefined,
      {
        courier: true,
        expectedFrom,
      },
    );
    await this.afterStatusChange(updated, status);
    return updated;
  }

  /** GĐ4.5: hệ thống tự hủy đơn quá hạn xác nhận (hoàn kho, trả voucher, yêu cầu hoàn tiền nếu đã trả trước). */
  async autoCancelUnconfirmed(
    orderId: number,
    confirmHours = DEFAULT_SLA.confirmHours,
  ) {
    const updated = await this.statuses.updateStatus(
      orderId,
      'CANCELLED',
      0,
      'SYSTEM',
      autoCancelReason(confirmHours),
      undefined,
      {
        system: true,
        expectedFrom: 'PENDING_CONFIRMATION',
      },
    );
    await this.afterStatusChange(updated, 'CANCELLED');
    return updated;
  }

  /** Tự động hoá: hệ thống xác nhận đơn thay shop (ghi người thao tác SYSTEM; đơn đã đổi trạng thái thì báo Conflict). */
  async autoConfirmBySystem(orderId: number, note: string) {
    const updated = await this.statuses.updateStatus(
      orderId,
      'PENDING_PICKUP',
      0,
      'SYSTEM',
      undefined,
      note,
      {
        system: true,
        expectedFrom: 'PENDING_CONFIRMATION',
      },
    );
    await this.afterStatusChange(updated, 'PENDING_PICKUP');
    return updated;
  }

  private async afterStatusChange(
    updated:
      | Awaited<ReturnType<OrderStatusRepository['updateStatus']>>
      | null
      | undefined,
    status: string,
  ) {
    const dto = { status };
    if (updated) {
      if (dto.status === 'CANCELLED' || dto.status === 'RETURNED')
        this.riskService.evaluateOrderSafely(updated.id);
      // Ghi nhận doanh thu khi giao hàng; hoàn lại nếu trả hàng từ DELIVERED
      if (dto.status === 'DELIVERED') {
        await this.revenue.creditOrderRevenue(updated.id);
      } else if (
        dto.status === 'RETURNED' &&
        updated.previousStatus === 'DELIVERED'
      ) {
        await this.revenue.refundOrderRevenue(updated.id);
        await this.paymentRefunds.requireRefundForOrder(
          updated.id,
          'Đơn hàng đã trả hàng.',
        );
      } else if (dto.status === 'CANCELLED') {
        await this.paymentRefunds.requireRefundForOrder(
          updated.id,
          'Đơn hàng đã bị hủy.',
        );
      }
      // Thông báo realtime cho người mua về trạng thái đơn hàng
      const meta = STATUS_LABELS[dto.status];
      if (meta) {
        void this.notificationService.notify({
          userId: updated.userId,
          type: 'ORDER',
          title: `Đơn hàng #${updated.id}: ${meta.label}`,
          message: meta.note,
          referenceId: updated.id,
          referenceType: 'ORDER',
        });
      }
      // Email thông báo cho người mua — chạy nền
      void this.sendStatusEmail(
        updated,
        dto.status as UpdateOrderStatusDto['status'],
      );
    }
  }

  async create(dto: CreateOrderDto, userId: number) {
    // Chống tự mua để đẩy lượt bán/đánh giá
    if (await this.cartRepository.hasOwnShopItems(userId, dto.cartItemIds)) {
      throw new BadRequestException(
        'Bạn không thể mua sản phẩm của chính gian hàng mình.',
      );
    }
    const { orders, replayed } = await this.checkout.createOrder(
      userId,
      dto.cartItemIds,
      {
        shippingName: dto.shippingName,
        shippingPhone: dto.shippingPhone,
        shippingAddress: dto.shippingAddress,
        shippingProvinceCode: dto.shippingProvinceCode,
      },
      [
        ...(dto.voucherCodes ?? []),
        ...(dto.voucherCode ? [dto.voucherCode.toUpperCase()] : []),
      ],
      dto.requestKey,
      dto.expectedTotal,
    );
    // Yêu cầu gửi lặp (cùng requestKey): trả lại đơn cũ, không gửi email/thông báo lần nữa.
    if (replayed) return { orders };
    // Gửi email xác nhận và thông báo cho từng seller tương ứng
    for (const order of orders) {
      if (order) {
        void this.sendConfirmationEmail(order, userId);
        void this.notifyNewOrder(order);
        this.riskService.evaluateOrderSafely(order.id);
      }
    }
    // Checkout nhiều shop tạo nhiều đơn; trả đủ để người mua thấy từng đơn (Đ1.4).
    return { orders };
  }

  async cancel(
    id: number,
    userId: number,
    dto: { reasonCode: BuyerCancelReason; note?: string },
  ) {
    const reasonText = buyerCancelText(dto.reasonCode, dto.note);
    const cancelled = await this.statuses.cancelOrder(id, userId, reasonText);
    if (cancelled) {
      this.riskService.evaluateOrderSafely(id);
      await this.paymentRefunds.requireRefundForOrder(
        id,
        `Người mua đã hủy đơn hàng: ${reasonText}.`,
      );
      // Báo cho shop biết khách hủy và vì sao (trước đây shop không nhận được thông báo nào).
      try {
        for (const sellerId of await this.orderRepository.getSellerIds(id)) {
          void this.notificationService.notifyShop(sellerId, {
            type: 'ORDER',
            title: `Khách đã hủy đơn #${id}`,
            message: `Lý do: ${reasonText}`,
            referenceId: id,
            referenceType: 'ORDER',
          });
        }
      } catch {
        // Lỗi gửi thông báo không làm hỏng việc hủy đơn.
      }
    }
    return cancelled;
  }

  async confirmReceived(id: number, userId: number) {
    const updated = await this.statuses.buyerConfirmReceived(id, userId);
    if (updated) {
      await this.revenue.creditOrderRevenue(updated.id);

      const meta = STATUS_LABELS['DELIVERED'];
      if (meta) {
        void this.notificationService.notify({
          userId: updated.userId,
          type: 'ORDER',
          title: `Đơn hàng #${updated.id}: ${meta.label}`,
          message: meta.note,
          referenceId: updated.id,
          referenceType: 'ORDER',
        });
      }

      try {
        const sellerIds = await this.orderRepository.getSellerIds(updated.id);
        for (const sellerId of sellerIds) {
          void this.notificationService.notifyShop(sellerId, {
            type: 'ORDER',
            title: 'Khách đã nhận hàng',
            message: `Đơn hàng #${updated.id} đã được khách hàng xác nhận nhận hàng thành công`,
            referenceId: updated.id,
            referenceType: 'ORDER',
          });
        }
      } catch {}

      void this.sendStatusEmail(updated, 'DELIVERED');
    }
    return updated;
  }

  updateOrder(
    id: number,
    dto: { sellerNote?: string | null },
    shopId: number,
    role: string,
  ) {
    // Only verify access, then update
    return this.statuses.updateOrderNote(id, dto.sellerNote, shopId, role);
  }

  /** Thông báo cho seller khi có đơn mới */
  private async notifyNewOrder(order: OrderWithSnapshots) {
    try {
      // Lấy danh sách seller sở hữu sản phẩm trong đơn
      const sellerIds = await this.orderRepository.getSellerIds(order.id);
      for (const sellerId of sellerIds) {
        void this.notificationService.notifyShop(sellerId, {
          type: 'ORDER',
          title: 'Đơn hàng mới',
          message: `Bạn có đơn hàng mới #${order.id} (${order.snapshots.length} sản phẩm)`,
          referenceId: order.id,
          referenceType: 'ORDER',
        });
      }
    } catch {
      // Không block luồng tạo đơn
    }
  }

  private async sendConfirmationEmail(
    order: OrderWithSnapshots,
    userId: number,
  ) {
    try {
      const user = await this.userRepository.findById(userId);
      if (!user) return;
      await this.mailService.sendOrderConfirmationEmail(user.email, {
        name: user.name,
        orderId: order.id,
        items: order.snapshots.map((s) => ({
          productName: s.productName,
          skuValue: s.skuValue,
          quantity: s.quantity,
          price: s.price,
        })),
        total: order.snapshots.reduce((sum, s) => sum + lineAmount(s), 0),
      });
    } catch {
      // Lỗi email không được làm hỏng luồng tạo đơn
    }
  }

  private async sendStatusEmail(order: OrderWithSnapshots, status: string) {
    try {
      const user = await this.userRepository.findById(order.userId);
      if (!user) return;
      const meta = STATUS_LABELS[status] ?? {
        label: status,
        note: '',
      };
      await this.mailService.sendOrderStatusEmail(user.email, {
        name: user.name,
        orderId: order.id,
        statusLabel: meta.label,
        statusNote: meta.note,
      });
    } catch {
      // Lỗi email không được làm hỏng luồng cập nhật trạng thái
    }
  }
}
