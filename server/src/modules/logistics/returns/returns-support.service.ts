import {
  disputedByOf,
  disputedFromOf,
  SHOP_DISPUTE_PREFIX,
} from './returns.core.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  Prisma,
  ReturnStatus,
} from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import {
  canMove,
  HOLDING_STATUSES,
  RETURN_WINDOW_DAYS,
} from './returns.core.js';
import { Tx, WalletDeduction, returnInclude } from './returns.types.js';

/** Phần dùng chung của trả hàng: nạp yêu cầu/đơn, chuyển trạng thái, gửi thông báo cho người mua và shop. */
/**
 * Hình dạng API của yêu cầu trả hàng: tách khiếu nại của shop (lưu kèm tiền tố trong disputeNote) thành
 * disputedBy/disputedFrom, và dựng `refunds` từ refundAmount/refundRef (refundRef có = đã chuyển tiền).
 */
export function shapeReturn<
  T extends {
    id: number;
    status: string;
    refundAmount: number;
    refundRef: string | null;
    refundedAt: Date | null;
    disputeNote: string | null;
    returnTrackingCode: string | null;
  },
>(r: T, paymentMethod: string) {
  const disputedBy = r.disputeNote ? disputedByOf(r) : null;
  return {
    ...r,
    disputeNote:
      disputedBy === 'SHOP'
        ? r.disputeNote!.slice(SHOP_DISPUTE_PREFIX.length)
        : r.disputeNote,
    disputedBy,
    disputedFrom: disputedBy === 'SHOP' ? disputedFromOf(r) : null,
    refunds:
      r.status === 'REFUNDED'
        ? [
            {
              id: r.id,
              amount: r.refundAmount,
              method: paymentMethod === 'COD' ? 'COD_TRANSFER' : paymentMethod,
              status: r.refundRef ? 'COMPLETED' : 'PENDING',
              reference: r.refundRef,
              paidAt: r.refundedAt,
            },
          ]
        : [],
  };
}

@Injectable()
export class ReturnsSupportService {
  private readonly logger = new Logger(ReturnsSupportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  async move(
    r: { id: number; status: ReturnStatus },
    to: ReturnStatus,
    data: Prisma.ReturnRequestUpdateManyMutationInput,
  ) {
    if (!canMove(r.status, to))
      throw new BadRequestException(
        `Không chuyển được yêu cầu từ ${r.status} sang ${to}.`,
      );
    const set = await this.prisma.returnRequest.updateMany({
      where: { id: r.id, status: r.status },
      data: { ...data, status: to },
    });
    if (set.count !== 1)
      throw new ConflictException(
        'Yêu cầu vừa được cập nhật, vui lòng tải lại.',
      );
  }

  async mustGet(id: number, scope: { buyerId?: number; sellerId?: number }) {
    const r = await this.prisma.returnRequest.findFirst({
      where: { id, ...scope },
      include: returnInclude,
    });
    if (!r) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng.');
    return r;
  }

  async withDetail(id: number) {
    const r = await this.prisma.returnRequest.findUniqueOrThrow({
      where: { id },
      include: returnInclude,
    });
    const snaps = await this.prisma.orderItem.findMany({
      where: { id: { in: r.items.map((i) => i.orderItemId) } },
      select: {
        id: true,
        productName: true,
        skuValue: true,
        price: true,
        image: true,
      },
    });
    const byId = new Map(snaps.map((s) => [s.id, s]));
    const order = await this.prisma.order.findUniqueOrThrow({
      where: { id: r.orderId },
      select: { paymentMethod: true },
    });
    return {
      ...shapeReturn(r, order.paymentMethod),
      deadlineAt: await this.deadlineAt(r.orderId),
      items: r.items.map(({ orderItem, ...i }) => {
        const s = byId.get(i.orderItemId);
        return {
          ...i,
          snapshotId: i.orderItemId,
          skuId: orderItem.skuId,
          productName: s?.productName ?? '',
          skuValue: s?.skuValue ?? '',
          unitPrice: Math.round(s?.price ?? 0),
          image: s?.image ?? null,
        };
      }),
    };
  }

  /** Danh sách yêu cầu trả hàng theo cùng hình dạng API với chi tiết (trừ hạn xử lý). */
  async shapeList<
    T extends {
      orderId: number;
      status: string;
      refundAmount: number;
      refundRef: string | null;
      refundedAt: Date | null;
      disputeNote: string | null;
      returnTrackingCode: string | null;
      id: number;
    },
  >(rows: T[]) {
    const orders = rows.length
      ? await this.prisma.order.findMany({
          where: { id: { in: [...new Set(rows.map((r) => r.orderId))] } },
          select: { id: true, paymentMethod: true },
        })
      : [];
    const method = new Map(orders.map((o) => [o.id, o.paymentMethod]));
    return rows.map((r) => shapeReturn(r, method.get(r.orderId) ?? 'COD'));
  }

  async loadOrder(db: Tx | PrismaService, orderId: number, buyerId: number) {
    const order = await db.order.findFirst({
      where: { id: orderId, userId: buyerId },
      select: {
        id: true,
        status: true,
        sellerId: true,
        total: true,
        shippingFee: true,
        items: {
          select: {
            id: true,
            skuId: true,
            quantity: true,
            price: true,
            lineTotal: true,
            productName: true,
            skuValue: true,
          },
        },
        history: {
          where: { status: 'DELIVERED' },
          select: { createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    return { ...order, deliveredAt: order.history[0]?.createdAt ?? null };
  }

  /** Hạn gửi yêu cầu trả hàng = lúc đơn được giao (OrderHistory DELIVERED) + RETURN_WINDOW_DAYS. */
  async deadlineAt(orderId: number, db: Tx | PrismaService = this.prisma) {
    const h = await db.orderHistory.findFirst({
      where: { orderId, status: 'DELIVERED' },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
    });
    return h
      ? new Date(h.createdAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000)
      : null;
  }

  findRejected(db: Tx | PrismaService, orderId: number) {
    return db.returnRequest.findFirst({
      where: { orderId, status: 'REJECTED' },
      select: { id: true, resolution: true },
      orderBy: { id: 'desc' },
    });
  }

  async heldQuantities(db: Tx | PrismaService, orderId: number) {
    const rows = await db.returnItem.groupBy({
      by: ['orderItemId'],
      where: { request: { orderId, status: { in: [...HOLDING_STATUSES] } } },
      _sum: { quantity: true },
    });
    return new Map<number, number>(
      rows.map(
        (r) => [r.orderItemId, r._sum?.quantity ?? 0] as [number, number],
      ),
    );
  }

  async notifyShop(shopId: number, title: string, message: string, id: number) {
    try {
      await this.notifications.notifyShop(shopId, {
        type: 'ORDER',
        title,
        message,
        referenceId: id,
        referenceType: 'RETURN',
      });
    } catch (err) {
      this.logger.warn(
        `Thông báo trả hàng cho shop #${shopId} lỗi: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  async notifyBuyer(
    userId: number,
    title: string,
    message: string,
    id: number,
  ) {
    try {
      await this.notifications.notify({
        userId,
        type: 'ORDER',
        title,
        message,
        referenceId: id,
        referenceType: 'RETURN',
      });
    } catch (err) {
      this.logger.warn(
        `Thông báo trả hàng cho người mua #${userId} lỗi: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  /** UC36: báo shop ví bị trừ do hoàn tiền trả hàng (trong ứng dụng + email). */
  notifyWalletDeduction(d: WalletDeduction | null) {
    if (!d) return;
    void this.notifications
      .notifyWalletChange(
        d.sellerId,
        {
          title: 'Trừ ví do hoàn tiền trả hàng',
          message: `Ví bị trừ ${d.amount.toLocaleString('vi-VN')}đ cho yêu cầu trả hàng #${d.returnId} (đơn #${d.orderId})`,
          referenceId: d.returnId,
          referenceType: 'RETURN',
        },
        { amount: -d.amount, balanceAfter: d.balanceAfter },
      )
      .catch(() => undefined);
  }
}
