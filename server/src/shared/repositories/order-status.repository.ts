import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  OrderStatus,
  ActorType,
} from '../../../generated/prisma/client.js';
import { ROLES } from '../constants/role.constants.js';
import { MessageService } from '../messages/index.js';
import { PrismaService } from '../services/prisma.service.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { DomainEventsService } from '../events/domain-events.service.js';
import { PricingService } from '../pricing/pricing.service.js';
import { STATUS_FLOW, isOrderStatus, orderInclude } from './order.types.js';

/** Trạng thái đơn do hành trình vận đơn quyết định khi giao qua hãng (provider SIM). */
const CARRIER_DRIVEN: OrderStatus[] = [
  'PENDING_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
];

/** Chuyển trạng thái đơn: shop cập nhật, người mua hủy/xác nhận đã nhận, hoàn kho khi hủy. */
@Injectable()
export class OrderStatusRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageService: MessageService,
    private readonly inventory: InventoryService,
    private readonly events: DomainEventsService,
    private readonly pricing: PricingService,
  ) {}

  /** Hoàn kho cho mọi dòng của đơn qua sổ kho; mỗi (loại, đơn, SKU) chỉ ghi được một lần. */
  private async restockOrder(
    tx: Prisma.TransactionClient,
    orderId: number,
    type: 'CANCEL_RESTOCK' | 'RETURN_RESTOCK',
    actorId: number | null,
    reason: string,
  ) {
    const snapshots = await tx.productSKUSnapshot.findMany({
      where: { orderId },
    });
    const bySku = new Map<number, number>();
    for (const snap of snapshots)
      bySku.set(snap.skuId, (bySku.get(snap.skuId) ?? 0) + snap.quantity);
    for (const [skuId, quantity] of bySku) {
      await this.inventory.apply(tx, {
        skuId,
        delta: quantity,
        type,
        referenceType: 'ORDER',
        referenceId: orderId,
        actorId,
        reason,
      });
    }
  }

  /** Kiểm tra quyền truy cập đơn hàng trong góc nhìn quản lý. */
  private async assertManageAccess(
    tx: Prisma.TransactionClient,
    orderId: number,
    userId: number,
    roleName: string,
  ) {
    const order = await tx.order.findFirst({
      where: { id: orderId, deletedAt: null },
      include: {
        snapshots: {
          select: {
            sku: { select: { product: { select: { createdById: true } } } },
          },
        },
      },
    });
    if (!order) {
      throw new NotFoundException(this.messageService.t('orderNotFound'));
    }
    if (roleName !== ROLES.ADMIN) {
      const ownsAll =
        order.createdById === userId ||
        order.snapshots.every((s) => s.sku.product.createdById === userId);
      if (!ownsAll) {
        throw new ForbiddenException(this.messageService.t('permissionDenied'));
      }
    }
    return order;
  }

  async updateOrderNote(
    orderId: number,
    sellerNote: string | null | undefined,
    shopId: number,
    roleName: string,
  ) {
    await this.assertManageAccess(this.prisma, orderId, shopId, roleName);

    return this.prisma.order.update({
      where: { id: orderId },
      data: { sellerNote, updatedById: shopId },
      include: orderInclude,
      omit: { checkoutKey: true },
    });
  }

  async updateStatus(
    orderId: number,
    nextStatus: string,
    userId: number,
    roleName: string,
    reason?: string,
    note?: string,
    /** GĐ3: cập nhật theo hành trình vận đơn (webhook hãng / Tự giao); ghi người thao tác là COURIER. */
    opts: {
      courier?: boolean;
      system?: boolean;
      expectedFrom?: OrderStatus;
    } = {},
  ) {
    // GĐ4.5: tác vụ tự động (tự hủy đơn quá hạn) đi cùng nhánh với hãng vận chuyển: không kiểm quyền shop, không có người thao tác.
    const auto = !!(opts.courier || opts.system);
    if (!isOrderStatus(nextStatus)) {
      throw new BadRequestException(
        this.messageService.t('invalidOrderStatus'),
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const order = auto
        ? await tx.order.findFirst({ where: { id: orderId, deletedAt: null } })
        : await this.assertManageAccess(tx, orderId, userId, roleName);
      if (!order)
        throw new NotFoundException(this.messageService.t('orderNotFound'));
      if (opts.expectedFrom && order.status !== opts.expectedFrom) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      // GĐ3: đơn đã có vận đơn qua hãng thì trạng thái giao hàng chạy theo hành trình, không đổi tay.
      const shipment = await tx.shipment.findUnique({
        where: { orderId },
        select: { id: true, provider: true, status: true },
      });
      if (shipment && !auto && shipment.status !== 'CANCELLED') {
        if (
          shipment.provider === 'SIM' &&
          CARRIER_DRIVEN.includes(nextStatus)
        ) {
          throw new BadRequestException(
            'Đơn giao qua hãng vận chuyển: trạng thái giao hàng được cập nhật theo hành trình vận đơn.',
          );
        }
        if (
          nextStatus === 'CANCELLED' &&
          ['PICKING', 'IN_TRANSIT', 'RETURNING'].includes(shipment.status)
        ) {
          throw new BadRequestException(
            'Hàng đang ở đơn vị vận chuyển, chưa hủy được đơn.',
          );
        }
      }
      const allowed = STATUS_FLOW[order.status as OrderStatus] ?? [];
      if (!allowed.includes(nextStatus)) {
        throw new BadRequestException(
          this.messageService.t('invalidOrderTransition'),
        );
      }

      // Chỉ chuyển nếu đơn vẫn ở trạng thái vừa đọc: yêu cầu đồng thời thứ hai
      // nhận 0 dòng và bị từ chối, nên kho/tiền chỉ bị tác động một lần.
      const claimed = await tx.order.updateMany({
        where: { id: orderId, status: order.status, deletedAt: null },
        data: { status: nextStatus, updatedById: auto ? null : userId },
      });
      if (claimed.count !== 1) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      // Hủy đơn khi vận đơn chưa được lấy hàng: hủy luôn vận đơn.
      if (
        nextStatus === 'CANCELLED' &&
        shipment &&
        shipment.status === 'CREATED'
      ) {
        await tx.shipment.updateMany({
          where: { id: shipment.id, status: 'CREATED' },
          data: { status: 'CANCELLED' },
        });
      }

      // Record Order History
      let actorType: ActorType = ActorType.SELLER;
      // 14/10: admin ghi ADMIN (trước đây ghi SYSTEM, lẫn với tác vụ tự động như IPN VNPAY).
      if (roleName === ROLES.ADMIN) actorType = ActorType.ADMIN;
      else if (roleName === ROLES.USER) actorType = ActorType.BUYER;
      if (opts.courier) actorType = ActorType.COURIER;
      if (opts.system) actorType = ActorType.SYSTEM;

      await tx.orderHistory.create({
        data: {
          orderId,
          oldStatus: order.status as OrderStatus,
          newStatus: nextStatus as OrderStatus,
          actorType,
          actorId: auto ? null : userId,
          reason,
          note,
        },
      });

      // GĐ2.4: hủy đơn thì trả lượt voucher và suất flash sale (trả hàng thì không).
      if (nextStatus === 'CANCELLED') {
        await this.pricing.release(tx, { orderId });
      }

      // Hoàn kho khi hủy / trả hàng (qua sổ kho)
      if (nextStatus === 'CANCELLED' || nextStatus === 'RETURNED') {
        await this.restockOrder(
          tx,
          orderId,
          nextStatus === 'CANCELLED' ? 'CANCEL_RESTOCK' : 'RETURN_RESTOCK',
          auto ? null : userId,
          reason ?? (nextStatus === 'CANCELLED' ? 'Hủy đơn' : 'Trả hàng'),
        );
      }

      await this.events.emit(tx, {
        type: 'ORDER_STATUS_CHANGED',
        aggregateType: 'ORDER',
        aggregateId: orderId,
        shopId: order.createdById,
        payload: {
          from: order.status,
          to: nextStatus,
          actorType,
          actorId: userId,
        },
      });

      const updated = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: orderInclude,
        omit: { checkoutKey: true },
      });
      return Object.assign(updated, {
        previousStatus: order.status as OrderStatus,
      });
    });
  }

  async cancelOrder(id: number, userId: number, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, userId, deletedAt: null },
        include: orderInclude,
        omit: { checkoutKey: true },
      });

      if (!order) {
        throw new BadRequestException(this.messageService.t('orderNotFound'));
      }
      if (
        order.status !== 'PENDING_CONFIRMATION' &&
        order.status !== 'PENDING_PICKUP'
      ) {
        throw new BadRequestException(
          this.messageService.t('cannotCancelOrder'),
        );
      }
      // Shop đã tạo vận đơn (hàng đang chờ hãng lấy) → người mua không tự hủy được, tránh vận đơn mồ côi.
      if (
        order.status === 'PENDING_PICKUP' &&
        order.shipment &&
        order.shipment.status !== 'CANCELLED'
      ) {
        throw new BadRequestException(
          'Shop đã tạo vận đơn cho đơn này. Vui lòng liên hệ shop qua Chat để hủy.',
        );
      }

      // Claim theo trạng thái vừa đọc để seller/buyer hủy đồng thời không hoàn kho hai lần.
      const claimed = await tx.order.updateMany({
        where: { id, userId, status: order.status, deletedAt: null },
        data: { status: 'CANCELLED' },
      });
      if (claimed.count !== 1) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      await tx.orderHistory.create({
        data: {
          orderId: id,
          oldStatus: order.status as OrderStatus,
          newStatus: 'CANCELLED',
          actorType: ActorType.BUYER,
          actorId: userId,
          reason: reason ?? null,
          note: 'Người mua hủy đơn',
        },
      });

      // Hoàn kho qua sổ kho
      await this.restockOrder(
        tx,
        id,
        'CANCEL_RESTOCK',
        userId,
        'Người mua hủy đơn',
      );
      await this.pricing.release(tx, { orderId: id });
      await this.events.emit(tx, {
        type: 'ORDER_STATUS_CHANGED',
        aggregateType: 'ORDER',
        aggregateId: id,
        shopId: order.createdById,
        payload: {
          from: order.status,
          to: 'CANCELLED',
          actorType: 'BUYER',
          actorId: userId,
        },
      });

      return tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
        omit: { checkoutKey: true },
      });
    });
  }

  async buyerConfirmReceived(id: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, userId, deletedAt: null },
      });
      if (!order) {
        throw new BadRequestException(this.messageService.t('orderNotFound'));
      }
      if (order.status !== 'PENDING_DELIVERY') {
        throw new BadRequestException(
          this.messageService.t('invalidOrderTransition'),
        );
      }

      const claimed = await tx.order.updateMany({
        where: { id, userId, status: 'PENDING_DELIVERY', deletedAt: null },
        data: { status: 'DELIVERED' },
      });
      if (claimed.count !== 1) {
        throw new ConflictException(
          this.messageService.t('orderStatusChanged'),
        );
      }
      await tx.orderHistory.create({
        data: {
          orderId: id,
          oldStatus: order.status as OrderStatus,
          newStatus: 'DELIVERED',
          actorType: ActorType.BUYER,
          actorId: userId,
          note: 'Người mua xác nhận đã nhận hàng',
        },
      });
      await this.events.emit(tx, {
        type: 'ORDER_STATUS_CHANGED',
        aggregateType: 'ORDER',
        aggregateId: id,
        shopId: order.createdById,
        payload: {
          from: order.status,
          to: 'DELIVERED',
          actorType: 'BUYER',
          actorId: userId,
        },
      });
      return tx.order.findUniqueOrThrow({
        where: { id },
        include: orderInclude,
        omit: { checkoutKey: true },
      });
    });
  }
}
