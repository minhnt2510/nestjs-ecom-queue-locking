import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma, ReturnDisposition, ReturnReason, ReturnStatus } from '../../../generated/prisma/client.js';
import { InventoryService } from '../../shared/inventory/inventory.service.js';
import { JobRunnerService } from '../../shared/jobs/job-runner.service.js';
import { WalletRepository } from '../../shared/repositories/wallet.repository.js';
import { PrismaService } from '../../shared/services/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import { buildReturnLines, canMove, HOLDING_STATUSES, OPEN_STATUSES, isShopOverdue, OVERDUE_NOTICE_WINDOW_HOURS, RETURN_WINDOW_DAYS, SHOP_RESPONSE_HOURS, withinWindow } from './returns.core.js';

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
export class ReturnsService implements OnModuleInit {
  private readonly logger = new Logger(ReturnsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly wallets: WalletRepository,
    private readonly notifications: NotificationService,
    private readonly jobs: JobRunnerService,
  ) {}

  // ===================== Người mua =====================

  /** Đơn của người mua còn trả được: dòng, số lượng còn lại, hạn. */
  async eligibility(orderId: number, buyerId: number) {
    const order = await this.loadOrder(this.prisma, orderId, buyerId);
    const held = await this.heldQuantities(this.prisma, orderId);
    const open = await this.prisma.returnRequest.findFirst({ where: { orderId, status: { in: [...OPEN_STATUSES] } }, select: { id: true, status: true } });
    const rejected = await this.findRejected(this.prisma, orderId);
    const blockedReason = rejected
      ? rejected.resolution
        ? `Sàn đã kết luận giữ quyết định từ chối (yêu cầu #${rejected.id}), đơn này không thể yêu cầu trả hàng lại.`
        : `Yêu cầu #${rejected.id} đã bị shop từ chối — nếu không đồng ý, hãy khiếu nại lên sàn thay vì gửi yêu cầu mới.`
      : null;
    return {
      orderId,
      deliveredAt: order.deliveredAt,
      deadlineAt: order.deliveredAt ? new Date(order.deliveredAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000) : null,
      canRequest: order.shopId !== null && order.status === 'DELIVERED' && withinWindow(order.deliveredAt) && !open && !rejected,
      openRequest: open,
      blockedReason,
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
      // Đã bị từ chối → không cho gửi yêu cầu mới để lách quyết định của shop / kết luận của sàn
      const rejected = await this.findRejected(tx, dto.orderId);
      if (rejected) {
        throw new BadRequestException(
          rejected.resolution
            ? 'Sàn đã kết luận giữ quyết định từ chối, đơn này không thể yêu cầu trả hàng lại.'
            : 'Yêu cầu trả hàng của đơn này đã bị từ chối — hãy khiếu nại lên sàn thay vì gửi yêu cầu mới.',
        );
      }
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
    // Người mua TỰ quyết định khiếu nại: khi shop từ chối, hoặc khi shop quá hạn phản hồi (không tự chuyển lên sàn)
    const overdue = r.status === 'REQUESTED' && isShopOverdue(r.createdAt);
    if (r.status !== 'REJECTED' && !overdue) {
      throw new BadRequestException(`Chỉ khiếu nại được khi shop đã từ chối, hoặc shop chưa phản hồi sau ${SHOP_RESPONSE_HOURS} giờ.`);
    }
    if (r.resolution) throw new BadRequestException('Sàn đã kết luận yêu cầu này.');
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

  /**
   * Shop chủ động nhắn người mua về yêu cầu trả hàng. Trước đây chỉ người mua mở được hội thoại;
   * mỗi cặp người mua – shop có một hội thoại duy nhất nên dùng lại nếu đã có.
   */
  async openChatForShop(id: number, shopId: number) {
    const r = await this.mustGet(id, { shopId });
    const conversation = await this.prisma.conversation.upsert({
      where: { buyerId_sellerId: { buyerId: r.buyerId, sellerId: shopId } },
      create: { buyerId: r.buyerId, sellerId: shopId },
      update: {},
      select: { id: true },
    });
    return { conversationId: conversation.id, returnId: r.id, orderId: r.orderId };
  }

  /** Duyệt: cấp mã vận đơn chiều về (hãng mô phỏng). */
  async approve(id: number, shopId: number, note?: string) {
    const r = await this.mustGet(id, { shopId });
    const code = `RT${String(r.id).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
    await this.move(r, 'APPROVED', { sellerNote: note?.trim() || null, returnTrackingCode: code, approvedAt: new Date() });
    await this.notifyBuyer(r.buyerId, 'Shop đã đồng ý trả hàng', `Yêu cầu #${r.id}: đóng gói, ghi mã gửi trả ${code} lên kiện, gửi về shop rồi bấm "Đã gửi hàng về shop" trong chi tiết đơn.`, r.id);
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

  /** Admin: danh sách yêu cầu trả hàng (mặc định đang khiếu nại), kèm chi tiết dòng hàng */
  async listForAdmin(status?: ReturnStatus) {
    const rows = await this.prisma.returnRequest.findMany({
      where: status ? { status } : {},
      select: { id: true },
      orderBy: { updatedAt: 'asc' },
      take: 100,
    });
    return Promise.all(rows.map((r) => this.withDetail(r.id)));
  }

  async detailForAdmin(id: number) {
    await this.mustGet(id, {});
    return this.withDetail(id);
  }

  /**
   * Hồ sơ phân xử đầy đủ cho admin: yêu cầu + đơn hàng (tiền, giao hàng, hành trình vận đơn) + hai bên
   * (kèm lịch sử trả hàng để nhận diện lạm dụng / shop hay từ chối) + tin nhắn giữa người mua và shop.
   */
  async caseForAdmin(id: number) {
    await this.mustGet(id, {});
    const r = await this.withDetail(id);
    const [order, buyer, shop, buyerReturns, shopReturns, conversation] = await Promise.all([
      this.prisma.order.findUniqueOrThrow({
        where: { id: r.orderId },
        select: {
          id: true, status: true, createdAt: true, paymentMethod: true,
          itemsSubtotal: true, productDiscount: true, comboDiscount: true, voucherDiscount: true,
          shippingFee: true, shippingDiscount: true, totalAmount: true,
          shippingName: true, shippingPhone: true, shippingAddress: true,
          history: { select: { newStatus: true, createdAt: true }, orderBy: { createdAt: 'asc' } },
          shipment: {
            select: {
              trackingCode: true, status: true, provider: true,
              events: { select: { status: true, note: true, occurredAt: true }, orderBy: { occurredAt: 'asc' } },
            },
          },
        },
      }),
      this.prisma.user.findUniqueOrThrow({ where: { id: r.buyerId }, select: { id: true, name: true, email: true, phoneNumber: true, createdAt: true } }),
      this.prisma.user.findUniqueOrThrow({ where: { id: r.shopId }, select: { id: true, name: true, shopName: true, email: true, phoneNumber: true } }),
      this.prisma.returnRequest.groupBy({ by: ['status'], where: { buyerId: r.buyerId }, _count: { _all: true } }),
      this.prisma.returnRequest.groupBy({ by: ['status'], where: { shopId: r.shopId }, _count: { _all: true } }),
      this.prisma.conversation.findUnique({ where: { buyerId_sellerId: { buyerId: r.buyerId, sellerId: r.shopId } }, select: { id: true } }),
    ]);
    const buyerOrders = await this.prisma.order.count({ where: { userId: r.buyerId, deletedAt: null } });
    // Số lần shop TỪNG từ chối (kể cả yêu cầu sau đó bị khiếu nại / sàn đảo ngược): có lý do từ chối mà
    // không phải do chính shop duyệt (shop duyệt → approvedAt có, resolvedById trống).
    const shopRejected = await this.prisma.returnRequest.count({
      where: { shopId: r.shopId, sellerNote: { not: null }, OR: [{ approvedAt: null }, { resolvedById: { not: null } }] },
    });
    // Người mua – shop dùng chung MỘT hội thoại cho mọi đơn → chỉ lấy tin trong khoảng xử lý yêu cầu này
    // (từ lúc gửi yêu cầu đến khi kết thúc). Tin trước đó trả riêng, giao diện ghi rõ và ẩn mặc định.
    const closedAt =
      r.status === 'REFUNDED' ? r.refundedAt : r.status === 'CANCELLED' || (r.status === 'REJECTED' && r.resolution) ? r.updatedAt : null;
    const msgSelect = { id: true, fromUserId: true, content: true, imageUrl: true, createdAt: true } as const;
    const [messages, earlierMessages] = conversation
      ? await Promise.all([
          this.prisma.message.findMany({
            where: { conversationId: conversation.id, createdAt: { gte: r.createdAt, ...(closedAt ? { lte: closedAt } : {}) } },
            select: msgSelect,
            orderBy: { createdAt: 'asc' },
            take: 200,
          }),
          this.prisma.message
            .findMany({ where: { conversationId: conversation.id, createdAt: { lt: r.createdAt } }, select: msgSelect, orderBy: { createdAt: 'desc' }, take: 30 })
            .then((rows) => rows.reverse()),
        ])
      : [[], []];
    const tally = (rows: Array<{ status: string; _count: { _all: number } }>) => {
      const by = Object.fromEntries(rows.map((x) => [x.status, x._count._all])) as Record<string, number>;
      return { total: rows.reduce((s, x) => s + x._count._all, 0), rejected: by.REJECTED ?? 0, disputed: by.DISPUTED ?? 0, refunded: by.REFUNDED ?? 0 };
    };
    const deliveredAt = [...order.history].reverse().find((h) => h.newStatus === 'DELIVERED')?.createdAt ?? null;
    return {
      ret: r,
      order: {
        id: order.id, status: order.status, createdAt: order.createdAt, deliveredAt, paymentMethod: order.paymentMethod,
        itemsSubtotal: order.itemsSubtotal, discount: order.productDiscount + order.comboDiscount + order.voucherDiscount,
        shippingFee: order.shippingFee - order.shippingDiscount, totalAmount: order.totalAmount,
        shippingName: order.shippingName, shippingPhone: order.shippingPhone, shippingAddress: order.shippingAddress,
        shipment: order.shipment
          ? { trackingCode: order.shipment.trackingCode, status: order.shipment.status, provider: order.shipment.provider, events: order.shipment.events }
          : null,
      },
      buyer: { ...buyer, orders: buyerOrders, returns: tally(buyerReturns) },
      shop: { id: shop.id, name: shop.shopName || shop.name, email: shop.email, phoneNumber: shop.phoneNumber, returns: { ...tally(shopReturns), rejected: shopRejected } },
      messages,
      earlierMessages,
      messagesFrom: r.createdAt,
      messagesTo: closedAt,
    };
  }

  // ===================== Hệ thống tự động =====================

  onModuleInit() {
    this.jobs.register('returns:overdue-notice', async (payload) => {
      await this.sendOverdueNotice((payload as { returnId: number }).returnId);
    });
    this.jobs.registerRecurring('returns:overdue-scan', 30 * 60_000, async () => {
      await this.scanOverdue();
    });
  }

  /**
   * Shop quá SHOP_RESPONSE_HOURS giờ chưa phản hồi: KHÔNG tự chuyển sàn, mà báo người mua rằng họ có thể
   * khiếu nại (nút hiện trong chi tiết đơn) và nhắc shop. Mỗi yêu cầu chỉ báo một lần (dedupeKey theo yêu cầu).
   */
  async scanOverdue(now = new Date()) {
    const due = new Date(now.getTime() - SHOP_RESPONSE_HOURS * 3_600_000);
    const from = new Date(due.getTime() - OVERDUE_NOTICE_WINDOW_HOURS * 3_600_000);
    const stale = await this.prisma.returnRequest.findMany({
      where: { status: 'REQUESTED', createdAt: { lt: due, gte: from } },
      select: { id: true },
      take: 200,
    });
    let queued = 0;
    for (const r of stale) {
      if (await this.jobs.enqueue('returns:overdue-notice', { returnId: r.id }, { dedupeKey: `return-overdue:${r.id}`, maxAttempts: 3 })) queued++;
    }
    if (queued) this.logger.log(`Báo quá hạn phản hồi cho ${queued} yêu cầu trả hàng`);
    return queued;
  }

  private async sendOverdueNotice(returnId: number) {
    const r = await this.prisma.returnRequest.findUnique({ where: { id: returnId }, select: { id: true, status: true, orderId: true, shopId: true, buyerId: true } });
    if (!r || r.status !== 'REQUESTED') return; // shop đã xử lý trong lúc chờ
    await this.notifyBuyer(
      r.buyerId,
      'Shop chưa phản hồi yêu cầu trả hàng',
      `Yêu cầu #${r.id} (đơn #${r.orderId}): shop chưa phản hồi sau ${SHOP_RESPONSE_HOURS} giờ. Bạn có thể bấm "Khiếu nại lên sàn" trong chi tiết đơn để sàn xem xét.`,
      r.id,
    );
    await this.notifyShop(
      r.shopId,
      'Yêu cầu trả hàng quá hạn phản hồi',
      `Yêu cầu #${r.id} (đơn #${r.orderId}) đã quá ${SHOP_RESPONSE_HOURS} giờ chưa phản hồi — người mua có thể khiếu nại lên sàn. Hãy xử lý sớm.`,
      r.id,
    );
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
      await this.notifyBuyer(r.buyerId, 'Sàn chấp nhận khiếu nại', `Yêu cầu #${r.id}: đóng gói, ghi mã gửi trả ${code} lên kiện, gửi về shop rồi bấm "Đã gửi hàng về shop" trong chi tiết đơn.`, r.id);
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

  private findRejected(db: Tx | PrismaService, orderId: number) {
    return db.returnRequest.findFirst({ where: { orderId, status: 'REJECTED' }, select: { id: true, resolution: true }, orderBy: { id: 'desc' } });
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
