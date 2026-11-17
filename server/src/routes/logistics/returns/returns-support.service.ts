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
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { canMove, HOLDING_STATUSES } from './returns.core.js';
import { Tx, WalletDeduction, returnInclude } from './returns.types.js';

/** Phần dùng chung của trả hàng: nạp yêu cầu/đơn, chuyển trạng thái, gửi thông báo cho người mua và shop. */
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

  async mustGet(id: number, scope: { buyerId?: number; shopId?: number }) {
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
    const snaps = await this.prisma.productSKUSnapshot.findMany({
      where: { id: { in: r.items.map((i) => i.snapshotId) } },
      select: {
        id: true,
        productName: true,
        skuValue: true,
        price: true,
        images: true,
      },
    });
    const byId = new Map(snaps.map((s) => [s.id, s]));
    return {
      ...r,
      items: r.items.map((i) => {
        const s = byId.get(i.snapshotId);
        const imgs = Array.isArray(s?.images) ? (s!.images as string[]) : [];
        return {
          ...i,
          productName: s?.productName ?? '',
          skuValue: s?.skuValue ?? '',
          unitPrice: Math.round(s?.price ?? 0),
          image: imgs[0] ?? null,
        };
      }),
    };
  }

  async loadOrder(db: Tx | PrismaService, orderId: number, buyerId: number) {
    const order = await db.order.findFirst({
      where: { id: orderId, userId: buyerId, deletedAt: null },
      select: {
        id: true,
        status: true,
        createdById: true,
        totalAmount: true,
        shippingFee: true,
        shippingDiscount: true,
        snapshots: {
          select: {
            id: true,
            skuId: true,
            quantity: true,
            price: true,
            lineTotal: true,
            productName: true,
            skuValue: true,
            sku: { select: { product: { select: { createdById: true } } } },
          },
        },
        history: {
          where: { newStatus: 'DELIVERED' },
          select: { createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    // Legacy orders may lack createdById; use the same SKU ownership as seller order access.
    // Never create an orphan return for shop 0 or guess an owner for a mixed-shop order.
    const owners = order.snapshots.map((s) => s.sku.product.createdById);
    const shopId =
      owners.length > 0 && owners.every((id) => id !== null && id === owners[0])
        ? owners[0]
        : null;
    return {
      ...order,
      shopId,
      deliveredAt: order.history[0]?.createdAt ?? null,
    };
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
      by: ['snapshotId'],
      where: { request: { orderId, status: { in: [...HOLDING_STATUSES] } } },
      _sum: { quantity: true },
    });
    return new Map<number, number>(
      rows.map((r) => [r.snapshotId, r._sum.quantity ?? 0] as [number, number]),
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
        d.shopId,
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
