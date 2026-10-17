import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma, ReturnDisposition, ReturnReason, ReturnStatus } from '../../../generated/prisma/client.js';
import { InventoryService } from '../../shared/inventory/inventory.service.js';
import { WalletRepository } from '../../shared/repositories/wallet.repository.js';
import { PrismaService } from '../../shared/services/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { buildReturnLines, canMove, HOLDING_STATUSES, OPEN_STATUSES, RETURN_WINDOW_DAYS, withinWindow } from './returns.core.js';

type Tx = Prisma.TransactionClient;

/** Phí sàn trên doanh thu (khớp FinanceService): hoàn cho người mua bao nhiêu thì trừ doanh thu ròng tương ứng. */
const FEE_PERCENT = 0.05;

export interface CreateReturnInput {
  orderId: number;
  items: Array<{ snapshotId: number; quantity: number }>;
  reason: ReturnReason;
  note?: string;
  images?: string[];
}

const returnInclude = {
  items: true,
  refunds: true,
} satisfies Prisma.ReturnRequestInclude;

/**
 * Trả hàng một phần (GĐ8). Người mua chọn dòng + số lượng trong 7 ngày kể từ khi giao; shop duyệt/từ chối
 * (duyệt cấp vận đơn chiều về mô phỏng), nhận hàng và chọn nhập lại kho / loại bỏ từng dòng; hệ thống tính
 * tiền hoàn từ giá snapshot, ghi `RefundRecord` và trừ doanh thu của shop. Từ chối → người mua khiếu nại,
 * sàn phân xử (`resolveDispute`, Admin A4 — Codex).
 */
@Injectable()
export class ReturnsService {
  private readonly logger = new Logger(ReturnsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly wallets: WalletRepository,
    private readonly notifications: NotificationService,
  ) {}

  // ===================== Người mua =====================

  /** Đơn của người mua còn trả được: dòng, số lượng còn lại, hạn. */
  async eligibility(orderId: number, buyerId: number) {
    const order = await this.loadOrder(this.prisma, orderId, buyerId);
    const held = await this.heldQuantities(this.prisma, orderId);
    const open = await this.prisma.returnRequest.findFirst({ where: { orderId, status: { in: [...OPEN_STATUSES] } }, select: { id: true, status: true } });
    return {
      orderId,
      deliveredAt: order.deliveredAt,
      deadlineAt: order.deliveredAt ? new Date(order.deliveredAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000) : null,
      canRequest: order.shopId !== null && order.status === 'DELIVERED' && withinWindow(order.deliveredAt) && !open,
      openRequest: open,
      lines: order.snapshots.map((s) => ({
        snapshotId: s.id,
        skuId: s.skuId,
        productName: s.productName,
        skuValue: s.skuValue,
        price: Math.round(s.price),
        quantity: s.quantity,
        returnable: Math.max(0, s.quantity - (held.get(s.id) ?? 0)),
      })),
    };
  }

  async create(buyerId: number, dto: CreateReturnInput) {
    const created = await this.prisma.$transaction(async (tx) => {
      // Khóa theo đơn: hai yêu cầu gửi cùng lúc không vượt số lượng / chồng nhau.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${8_000_000_000 + dto.orderId}::bigint)::text AS locked`;
      const order = await this.loadOrder(tx, dto.orderId, buyerId);
      if (order.shopId === null) throw new BadRequestException('Không xác định được một shop sở hữu toàn bộ đơn hàng. Vui lòng liên hệ quản trị viên.');
      if (order.status !== 'DELIVERED') throw new BadRequestException('Chỉ trả hàng cho đơn đã giao thành công.');
      if (!withinWindow(order.deliveredAt)) throw new BadRequestException(`Đã quá ${RETURN_WINDOW_DAYS} ngày kể từ khi nhận hàng.`);
      const open = await tx.returnRequest.count({ where: { orderId: dto.orderId, status: { in: [...OPEN_STATUSES] } } });
      if (open) throw new ConflictException('Đơn này đang có một yêu cầu trả hàng chưa xử lý xong.');
      const held = await this.heldQuantities(tx, dto.orderId);
      const maxRefund = Math.max(0, order.totalAmount - order.shippingFee + order.shippingDiscount);
      const { lines, total, errors } = buildReturnLines(
        order.snapshots.map((s) => ({ id: s.id, skuId: s.skuId, quantity: s.quantity, price: s.price })),
        dto.items,
        held,
        maxRefund,
      );
      if (errors.length) throw new BadRequestException(errors.join(' '));
      return tx.returnRequest.create({
        data: {
          orderId: dto.orderId,
          buyerId,
          shopId: order.shopId,
          reason: dto.reason,
          note: dto.note?.trim() || null,
          images: dto.images ?? [],
          refundAmount: total,
          deadlineAt: new Date(order.deliveredAt!.getTime() + RETURN_WINDOW_DAYS * 86_400_000),
          items: { create: lines.map((l) => ({ snapshotId: l.snapshotId, skuId: l.skuId, quantity: l.quantity, refund: l.refund })) },
        },
        include: returnInclude,
      });
    });
    await this.notifyShop(created.shopId, 'Yêu cầu trả hàng mới', `Đơn #${created.orderId}: người mua muốn trả ${created.items.length} dòng, hoàn ${created.refundAmount.toLocaleString('vi-VN')}đ.`, created.id);
    return this.withDetail(created.id);
  }

  mine(buyerId: number) {
    return this.prisma.returnRequest.findMany({ where: { buyerId }, include: returnInclude, orderBy: { createdAt: 'desc' }, take: 50 });
  }

  async cancel(id: number, buyerId: number) {
    const r = await this.mustGet(id, { buyerId });
    await this.move(r, 'CANCELLED', {});
    return this.withDetail(id);
  }

  /** Người mua báo đã gửi hàng về (theo mã vận đơn chiều về shop cấp). */
  async markShipped(id: number, buyerId: number) {
    const r = await this.mustGet(id, { buyerId });
    await this.move(r, 'SHIPPING_BACK', {});
    await this.notifyShop(r.shopId, 'Người mua đã gửi hàng trả', `Yêu cầu #${r.id} (đơn #${r.orderId}) đang trên đường về shop, mã ${r.returnTrackingCode ?? '—'}.`, r.id);
    return this.withDetail(id);
  }

  /** Người mua khiếu nại khi shop từ chối (trong hạn trả hàng). */
  async dispute(id: number, buyerId: number, note: string) {
    const r = await this.mustGet(id, { buyerId });
    if (new Date() > new Date(r.deadlineAt.getTime() + 3 * 86_400_000)) throw new BadRequestException('Đã quá hạn khiếu nại (3 ngày sau hạn trả hàng).');
    await this.move(r, 'DISPUTED', { disputeNote: note.trim() });
    return this.withDetail(id);
  }

  // ===================== Shop =====================

  listForShop(shopId: number, status?: ReturnStatus) {
    return this.prisma.returnRequest.findMany({
      where: { shopId, ...(status ? { status } : {}) },
      include: returnInclude,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async detailForShop(id: number, shopId: number) {
    await this.mustGet(id, { shopId });
    return this.withDetail(id);
  }

  /** Duyệt: cấp mã vận đơn chiều về (hãng mô phỏng). */
  async approve(id: number, shopId: number, note?: string) {
    const r = await this.mustGet(id, { shopId });
    const code = `RT${String(r.id).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
    await this.move(r, 'APPROVED', { sellerNote: note?.trim() || null, returnTrackingCode: code, approvedAt: new Date() });
    await this.notifyBuyer(r.buyerId, 'Shop đã đồng ý trả hàng', `Yêu cầu #${r.id}: gửi hàng về shop với mã vận đơn ${code}, rồi bấm "Đã gửi hàng".`, r.id);
    return this.withDetail(id);
  }

  async reject(id: number, shopId: number, reason: string) {
    const r = await this.mustGet(id, { shopId });
    await this.move(r, 'REJECTED', { sellerNote: reason.trim() });
    await this.notifyBuyer(r.buyerId, 'Shop từ chối trả hàng', `Yêu cầu #${r.id}: ${reason.trim()}. Bạn có thể khiếu nại để sàn xem xét.`, r.id);
    return this.withDetail(id);
  }

  /**
   * Shop nhận hàng trả: chọn nhập lại kho / loại bỏ từng dòng, rồi hệ thống hoàn tiền (một transaction):
   * nhập kho qua sổ kho (RETURN_RESTOCK), ghi RefundRecord, trừ doanh thu ròng của shop.
   */
  async receive(id: number, shopId: number, actorId: number, dispositions: Array<{ itemId: number; disposition: 'RESTOCK' | 'DISCARD' }>) {
    const r = await this.mustGet(id, { shopId });
    if (!canMove(r.status, 'RECEIVED')) throw new BadRequestException('Chỉ nhận hàng khi người mua đã gửi hàng về.');
    const byItem = new Map(dispositions.map((d) => [d.itemId, d.disposition]));
    const missing = r.items.filter((i) => !byItem.has(i.id));
    if (missing.length) throw new BadRequestException('Chọn nhập kho hoặc loại bỏ cho mọi dòng.');

    await this.prisma.$transaction(async (tx) => {
      const set = await tx.returnRequest.updateMany({ where: { id, status: r.status }, data: { status: 'RECEIVED', receivedAt: new Date() } });
      if (set.count !== 1) throw new ConflictException('Yêu cầu vừa được cập nhật, vui lòng tải lại.');
      for (const item of r.items) {
        const disposition = byItem.get(item.id)! as ReturnDisposition;
        await tx.returnItem.update({ where: { id: item.id }, data: { disposition } });
        if (disposition === 'RESTOCK') {
          await this.inventory.apply(tx, {
            skuId: item.skuId,
            delta: item.quantity,
            type: 'RETURN_RESTOCK',
            referenceType: 'RETURN_ITEM',
            referenceId: item.id,
            reason: `Nhập lại từ trả hàng #${r.id} (đơn #${r.orderId})`,
            actorId,
          });
        }
      }
      await this.refund(tx, { ...r, status: 'RECEIVED' }, actorId);
    });
    await this.notifyBuyer(r.buyerId, 'Đã ghi nhận khoản hoàn trả hàng', `Yêu cầu #${r.id}: shop đã nhận hàng. Khoản hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ đang chờ chuyển cho bạn.`, r.id);
    return this.withDetail(id);
  }

  // ===================== Sàn (Admin, A4 — Codex) =====================

  listDisputes() {
    return this.prisma.returnRequest.findMany({ where: { status: 'DISPUTED' }, include: returnInclude, orderBy: { updatedAt: 'asc' } });
  }

  /**
   * Phân xử khiếu nại: `APPROVE_RETURN` → chuyển sang APPROVED (cấp vận đơn chiều về, đi tiếp luồng trả);
   * `REJECT` → giữ từ chối, ghi kết luận. Chỉ áp cho yêu cầu đang DISPUTED.
   */
  async resolveDispute(id: number, decision: 'APPROVE_RETURN' | 'REJECT', adminId: number, note: string) {
    const r = await this.mustGet(id, {});
    if (r.status !== 'DISPUTED') throw new BadRequestException('Yêu cầu không ở trạng thái khiếu nại.');
    if (decision === 'APPROVE_RETURN') {
      const code = `RT${String(r.id).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
      await this.move(r, 'APPROVED', { resolution: note.trim(), resolvedById: adminId, returnTrackingCode: code, approvedAt: new Date() });
      await this.notifyBuyer(r.buyerId, 'Sàn chấp nhận khiếu nại', `Yêu cầu #${r.id}: gửi hàng về shop với mã ${code}.`, r.id);
      await this.notifyShop(r.shopId, 'Sàn chấp nhận khiếu nại trả hàng', `Yêu cầu #${r.id} (đơn #${r.orderId}): ${note.trim()}`, r.id);
    } else {
      await this.move(r, 'REJECTED', { resolution: note.trim(), resolvedById: adminId });
      await this.notifyBuyer(r.buyerId, 'Sàn giữ quyết định từ chối', `Yêu cầu #${r.id}: ${note.trim()}`, r.id);
    }
    return this.withDetail(id);
  }

  // ===================== nội bộ =====================

  private async refund(tx: Tx, r: { id: number; orderId: number; shopId: number; status: string; refundAmount: number }, actorId: number) {
    const order = await tx.order.findUniqueOrThrow({ where: { id: r.orderId }, select: { paymentMethod: true } });
    await tx.refundRecord.create({
      data: {
        orderId: r.orderId,
        returnId: r.id,
        amount: r.refundAmount,
        // COD: shop chuyển trả người mua; VNPAY: chờ hoàn qua cổng (đối soát ở màn tài chính)
        method: order.paymentMethod === 'VNPAY' ? 'VNPAY' : 'COD_TRANSFER',
        status: 'PENDING',
        note: `Hoàn trả hàng một phần #${r.id}`,
        createdById: actorId,
      },
    });
    // Trừ doanh thu ròng đã ghi cho shop (idempotent theo yêu cầu trả).
    const net = Math.round(r.refundAmount * (1 - FEE_PERCENT) * 100) / 100;
    if (net > 0) {
      const wallet = await this.wallets.lockForUpdate(r.shopId, tx);
      const exists = await tx.walletTransaction.findFirst({ where: { walletId: wallet.id, referenceType: 'RETURN', referenceId: r.id } });
      if (!exists) {
        const balanceAfter = Math.round((wallet.balance - net) * 100) / 100;
        await tx.wallet.update({ where: { id: wallet.id }, data: { balance: balanceAfter } });
        await tx.walletTransaction.create({
          data: { walletId: wallet.id, type: 'REFUND', amount: -net, balanceAfter, referenceType: 'RETURN', referenceId: r.id, note: `Hoàn trả hàng #${r.id} của đơn #${r.orderId}` },
        });
      }
    }
    const set = await tx.returnRequest.updateMany({ where: { id: r.id, status: 'RECEIVED' }, data: { status: 'REFUNDED', refundedAt: new Date() } });
    if (set.count !== 1) throw new ConflictException('Yêu cầu vừa được cập nhật, vui lòng tải lại.');
  }

  private async move(r: { id: number; status: ReturnStatus }, to: ReturnStatus, data: Prisma.ReturnRequestUpdateManyMutationInput) {
    if (!canMove(r.status, to)) throw new BadRequestException(`Không chuyển được yêu cầu từ ${r.status} sang ${to}.`);
    const set = await this.prisma.returnRequest.updateMany({ where: { id: r.id, status: r.status }, data: { ...data, status: to } });
    if (set.count !== 1) throw new ConflictException('Yêu cầu vừa được cập nhật, vui lòng tải lại.');
  }

  private async mustGet(id: number, scope: { buyerId?: number; shopId?: number }) {
    const r = await this.prisma.returnRequest.findFirst({ where: { id, ...scope }, include: returnInclude });
    if (!r) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng.');
    return r;
  }

  private async withDetail(id: number) {
    const r = await this.prisma.returnRequest.findUniqueOrThrow({ where: { id }, include: returnInclude });
    const snaps = await this.prisma.productSKUSnapshot.findMany({
      where: { id: { in: r.items.map((i) => i.snapshotId) } },
      select: { id: true, productName: true, skuValue: true, price: true, images: true },
    });
    const byId = new Map(snaps.map((s) => [s.id, s]));
    return {
      ...r,
      items: r.items.map((i) => {
        const s = byId.get(i.snapshotId);
        const imgs = Array.isArray(s?.images) ? (s!.images as string[]) : [];
        return { ...i, productName: s?.productName ?? '', skuValue: s?.skuValue ?? '', unitPrice: Math.round(s?.price ?? 0), image: imgs[0] ?? null };
      }),
    };
  }

  private async loadOrder(db: Tx | PrismaService, orderId: number, buyerId: number) {
    const order = await db.order.findFirst({
      where: { id: orderId, userId: buyerId, deletedAt: null },
      select: {
        id: true,
        status: true,
        createdById: true,
        totalAmount: true,
        shippingFee: true,
        shippingDiscount: true,
        snapshots: { select: { id: true, skuId: true, quantity: true, price: true, productName: true, skuValue: true, sku: { select: { product: { select: { createdById: true } } } } } },
        history: { where: { newStatus: 'DELIVERED' }, select: { createdAt: true }, orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng.');
    // Legacy orders may lack createdById; use the same SKU ownership as seller order access.
    // Never create an orphan return for shop 0 or guess an owner for a mixed-shop order.
    const owners = order.snapshots.map((s) => s.sku.product.createdById);
    const shopId = owners.length > 0 && owners.every((id) => id !== null && id === owners[0])
      ? owners[0]
      : null;
    return { ...order, shopId, deliveredAt: order.history[0]?.createdAt ?? null };
  }

  private async heldQuantities(db: Tx | PrismaService, orderId: number) {
    const rows = await db.returnItem.groupBy({
      by: ['snapshotId'],
      where: { request: { orderId, status: { in: [...HOLDING_STATUSES] } } },
      _sum: { quantity: true },
    });
    return new Map<number, number>(rows.map((r) => [r.snapshotId, r._sum.quantity ?? 0] as [number, number]));
  }

  private async notifyShop(shopId: number, title: string, message: string, id: number) {
    try {
      await this.notifications.notifyShop(shopId, { type: 'ORDER', title, message, referenceId: id, referenceType: 'RETURN' });
    } catch (err) {
      this.logger.warn(`Thông báo trả hàng cho shop #${shopId} lỗi: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private async notifyBuyer(userId: number, title: string, message: string, id: number) {
    try {
      await this.notifications.notify({ userId, type: 'ORDER', title, message, referenceId: id, referenceType: 'RETURN' });
    } catch (err) {
      this.logger.warn(`Thông báo trả hàng cho người mua #${userId} lỗi: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
