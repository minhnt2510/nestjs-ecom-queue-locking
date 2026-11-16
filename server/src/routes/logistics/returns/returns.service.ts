import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type {
  Prisma,
  ReturnDisposition,
  ReturnReason,
  ReturnStatus,
} from '../../../../generated/prisma/client.js';
import { InventoryService } from '../../../shared/inventory/inventory.service.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { WalletRepository } from '../../../shared/repositories/wallet.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { shipmentEvents } from '../../../shared/shipping/shipment-events.js';
import { sellerNet } from '../../../shared/utils/money.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { AiService } from '../../ai-services/ai/ai.service.js';
import { isPlatformPaid } from '../../ordering/payment/vietqr.js';
import {
  disputeSignals,
  maskContact,
  ruleSuggestion,
  viLabel,
  vnTime,
  type DisputeSuggestion,
} from './dispute-signals.js';
import {
  buildReturnLines,
  canMove,
  canShopDispute,
  HOLDING_STATUSES,
  OPEN_STATUSES,
  isNoGoodsReason,
  isShopOverdue,
  notReceivedRequest,
  OVERDUE_NOTICE_WINDOW_HOURS,
  RETURN_WINDOW_DAYS,
  SHOP_RESPONSE_HOURS,
  withinWindow,
} from './returns.core.js';

/** Khoản trừ ví shop khi hoàn tiền trả hàng — dùng để báo biến động số dư (UC36). */
type WalletDeduction = {
  shopId: number;
  orderId: number;
  returnId: number;
  amount: number;
  balanceAfter: number;
};

type Tx = Prisma.TransactionClient;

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
    private readonly ai: AiService,
  ) {}

  // ===================== Người mua =====================

  /** Đơn của người mua còn trả được: dòng, số lượng còn lại, hạn. */
  async eligibility(orderId: number, buyerId: number) {
    const order = await this.loadOrder(this.prisma, orderId, buyerId);
    const held = await this.heldQuantities(this.prisma, orderId);
    const open = await this.prisma.returnRequest.findFirst({
      where: { orderId, status: { in: [...OPEN_STATUSES] } },
      select: { id: true, status: true },
    });
    const rejected = await this.findRejected(this.prisma, orderId);
    const blockedReason = rejected
      ? rejected.resolution
        ? `Sàn đã kết luận giữ quyết định từ chối (yêu cầu #${rejected.id}), đơn này không thể yêu cầu trả hàng lại.`
        : `Yêu cầu #${rejected.id} đã bị shop từ chối — nếu không đồng ý, hãy khiếu nại lên sàn thay vì gửi yêu cầu mới.`
      : null;
    const notReceived = notReceivedRequest(order.snapshots, held, order);
    return {
      orderId,
      deliveredAt: order.deliveredAt,
      /** Báo "chưa nhận được hàng" được không (cả đơn, chưa dòng nào bị trả) và số tiền sẽ hoàn (gồm phí ship) */
      canReportNotReceived: !notReceived.error,
      notReceivedRefund: notReceived.error ? 0 : Math.max(0, order.totalAmount),
      deadlineAt: order.deliveredAt
        ? new Date(
            order.deliveredAt.getTime() + RETURN_WINDOW_DAYS * 86_400_000,
          )
        : null,
      canRequest:
        order.shopId !== null &&
        order.status === 'DELIVERED' &&
        withinWindow(order.deliveredAt) &&
        !open &&
        !rejected,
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
      if (order.shopId === null)
        throw new BadRequestException(
          'Không xác định được một shop sở hữu toàn bộ đơn hàng. Vui lòng liên hệ quản trị viên.',
        );
      if (order.status !== 'DELIVERED')
        throw new BadRequestException(
          'Chỉ trả hàng cho đơn đã giao thành công.',
        );
      if (!withinWindow(order.deliveredAt))
        throw new BadRequestException(
          `Đã quá ${RETURN_WINDOW_DAYS} ngày kể từ khi nhận hàng.`,
        );
      const open = await tx.returnRequest.count({
        where: { orderId: dto.orderId, status: { in: [...OPEN_STATUSES] } },
      });
      if (open)
        throw new ConflictException(
          'Đơn này đang có một yêu cầu trả hàng chưa xử lý xong.',
        );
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
      const maxRefund = Math.max(
        0,
        order.totalAmount - order.shippingFee + order.shippingDiscount,
      );
      // "Chưa nhận được hàng": luôn cả đơn (bỏ qua dòng client gửi) và hoàn cả phí ship.
      const notReceived = isNoGoodsReason(dto.reason)
        ? notReceivedRequest(order.snapshots, held, order)
        : null;
      if (notReceived?.error) throw new BadRequestException(notReceived.error);
      const {
        lines,
        total: itemsTotal,
        errors,
      } = buildReturnLines(
        order.snapshots.map((s) => ({
          id: s.id,
          skuId: s.skuId,
          quantity: s.quantity,
          price: s.price,
          lineTotal: s.lineTotal,
        })),
        notReceived ? notReceived.items : dto.items,
        held,
        maxRefund,
      );
      if (errors.length) throw new BadRequestException(errors.join(' '));
      const total = notReceived
        ? Math.min(order.totalAmount, itemsTotal + notReceived.shippingRefund)
        : itemsTotal;
      return tx.returnRequest.create({
        data: {
          orderId: dto.orderId,
          buyerId,
          shopId: order.shopId,
          reason: dto.reason,
          note: dto.note?.trim() || null,
          images: dto.images ?? [],
          refundAmount: total,
          deadlineAt: new Date(
            order.deliveredAt!.getTime() + RETURN_WINDOW_DAYS * 86_400_000,
          ),
          items: {
            create: lines.map((l) => ({
              snapshotId: l.snapshotId,
              skuId: l.skuId,
              quantity: l.quantity,
              refund: l.refund,
            })),
          },
        },
        include: returnInclude,
      });
    });
    await this.notifyShop(
      created.shopId,
      isNoGoodsReason(created.reason)
        ? 'Người mua báo chưa nhận được hàng'
        : 'Yêu cầu trả hàng mới',
      isNoGoodsReason(created.reason)
        ? `Đơn #${created.orderId}: người mua báo chưa nhận được hàng, đề nghị hoàn ${created.refundAmount.toLocaleString('vi-VN')}đ. Kiểm tra với đơn vị vận chuyển rồi đồng ý hoàn tiền hoặc từ chối kèm lý do.`
        : `Đơn #${created.orderId}: người mua muốn trả ${created.items.length} dòng, hoàn ${created.refundAmount.toLocaleString('vi-VN')}đ.`,
      created.id,
    );
    return this.withDetail(created.id);
  }

  mine(buyerId: number) {
    return this.prisma.returnRequest.findMany({
      where: { buyerId },
      include: returnInclude,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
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
    await this.notifyShop(
      r.shopId,
      'Người mua đã gửi hàng trả',
      `Yêu cầu #${r.id} (đơn #${r.orderId}) đang trên đường về shop, mã ${r.returnTrackingCode ?? '—'}.`,
      r.id,
    );
    return this.withDetail(id);
  }

  /** Người mua khiếu nại khi shop từ chối (trong hạn trả hàng). */
  async dispute(id: number, buyerId: number, note: string) {
    const r = await this.mustGet(id, { buyerId });
    // Người mua TỰ quyết định khiếu nại: khi shop từ chối, hoặc khi shop quá hạn phản hồi (không tự chuyển lên sàn)
    const overdue = r.status === 'REQUESTED' && isShopOverdue(r.createdAt);
    if (r.status !== 'REJECTED' && !overdue) {
      throw new BadRequestException(
        `Chỉ khiếu nại được khi shop đã từ chối, hoặc shop chưa phản hồi sau ${SHOP_RESPONSE_HOURS} giờ.`,
      );
    }
    if (r.resolution)
      throw new BadRequestException('Sàn đã kết luận yêu cầu này.');
    if (new Date() > new Date(r.deadlineAt.getTime() + 3 * 86_400_000))
      throw new BadRequestException(
        'Đã quá hạn khiếu nại (3 ngày sau hạn trả hàng).',
      );
    await this.move(r, 'DISPUTED', {
      disputeNote: note.trim(),
      disputedBy: 'BUYER',
      disputedFrom: r.status,
    });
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
    return {
      conversationId: conversation.id,
      returnId: r.id,
      orderId: r.orderId,
    };
  }

  /** Duyệt: cấp mã vận đơn chiều về (hãng mô phỏng). */
  async approve(id: number, shopId: number, note?: string) {
    const r = await this.mustGet(id, { shopId });
    if (isNoGoodsReason(r.reason)) {
      // Chưa nhận được hàng: không có gì để gửi trả, shop đồng ý là hoàn tiền luôn.
      await this.refundWithoutReturn(r, shopId, {
        sellerNote: note?.trim() || null,
      });
      await this.notifyBuyer(
        r.buyerId,
        'Shop đồng ý hoàn tiền',
        `Yêu cầu #${r.id}: shop xác nhận bạn chưa nhận được hàng. Khoản hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ đang chờ chuyển cho bạn.`,
        r.id,
      );
      return this.withDetail(id);
    }
    const code = `RT${String(r.id).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
    await this.move(r, 'APPROVED', {
      sellerNote: note?.trim() || null,
      returnTrackingCode: code,
      approvedAt: new Date(),
    });
    await this.notifyBuyer(
      r.buyerId,
      'Shop đã đồng ý trả hàng',
      `Yêu cầu #${r.id}: đóng gói, ghi mã gửi trả ${code} lên kiện, gửi về shop rồi bấm "Đã gửi hàng về shop" trong chi tiết đơn.`,
      r.id,
    );
    return this.withDetail(id);
  }

  /**
   * UC25: shop khiếu nại yêu cầu trả hàng lên sàn thay vì tự quyết.
   * - Đang chờ shop xử lý (REQUESTED): shop cho rằng yêu cầu không hợp lệ (ảnh không khớp, quá hạn dùng...).
   * - Hàng trả đang về (SHIPPING_BACK): hàng nhận lại không đúng / bị hư do người mua → chưa hoàn tiền, chờ sàn.
   * Tiền vẫn bị giữ (DISPUTED nằm trong trạng thái mở) cho tới khi sàn phân xử (UC30).
   */
  async shopDispute(
    id: number,
    shopId: number,
    note: string,
    images: string[] = [],
  ) {
    const r = await this.mustGet(id, { shopId });
    if (!canShopDispute(r.status, r.resolution)) {
      throw new BadRequestException(
        'Chỉ khiếu nại được khi yêu cầu đang chờ shop xử lý hoặc hàng trả đang gửi về shop, và sàn chưa kết luận.',
      );
    }
    await this.move(r, 'DISPUTED', {
      disputedBy: 'SHOP',
      disputedFrom: r.status,
      shopDisputeNote: note.trim(),
      shopDisputeImages: images,
    });
    await this.notifyBuyer(
      r.buyerId,
      'Shop đã chuyển yêu cầu trả hàng lên sàn',
      `Yêu cầu #${r.id}: shop khiếu nại "${note.trim()}". Sàn sẽ xem xét bằng chứng của hai bên và thông báo kết quả.`,
      r.id,
    );
    try {
      await this.notifications.broadcast(
        'ADMIN',
        'Khiếu nại trả hàng mới từ shop',
        `Yêu cầu #${r.id} (đơn #${r.orderId}) cần sàn phân xử.`,
        {
          referenceId: r.id,
          referenceType: 'RETURN',
        },
      );
    } catch (err) {
      this.logger.warn(
        `Báo admin khiếu nại #${r.id} lỗi: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return this.withDetail(id);
  }

  async reject(id: number, shopId: number, reason: string) {
    const r = await this.mustGet(id, { shopId });
    await this.move(r, 'REJECTED', { sellerNote: reason.trim() });
    await this.notifyBuyer(
      r.buyerId,
      'Shop từ chối trả hàng',
      `Yêu cầu #${r.id}: ${reason.trim()}. Bạn có thể khiếu nại để sàn xem xét.`,
      r.id,
    );
    return this.withDetail(id);
  }

  /**
   * Shop nhận hàng trả: chọn nhập lại kho / loại bỏ từng dòng, rồi hệ thống hoàn tiền (một transaction):
   * nhập kho qua sổ kho (RETURN_RESTOCK), ghi RefundRecord, trừ doanh thu ròng của shop.
   */
  async receive(
    id: number,
    shopId: number,
    actorId: number,
    dispositions: Array<{ itemId: number; disposition: 'RESTOCK' | 'DISCARD' }>,
  ) {
    const r = await this.mustGet(id, { shopId });
    if (!canMove(r.status, 'RECEIVED'))
      throw new BadRequestException(
        'Chỉ nhận hàng khi người mua đã gửi hàng về.',
      );
    const byItem = new Map(dispositions.map((d) => [d.itemId, d.disposition]));
    const missing = r.items.filter((i) => !byItem.has(i.id));
    if (missing.length)
      throw new BadRequestException('Chọn nhập kho hoặc loại bỏ cho mọi dòng.');

    const deduction = await this.prisma.$transaction(async (tx) => {
      const set = await tx.returnRequest.updateMany({
        where: { id, status: r.status },
        data: { status: 'RECEIVED', receivedAt: new Date() },
      });
      if (set.count !== 1)
        throw new ConflictException(
          'Yêu cầu vừa được cập nhật, vui lòng tải lại.',
        );
      for (const item of r.items) {
        const disposition = byItem.get(item.id)! as ReturnDisposition;
        await tx.returnItem.update({
          where: { id: item.id },
          data: { disposition },
        });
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
      return this.refund(tx, { ...r, status: 'RECEIVED' }, actorId);
    });
    this.notifyWalletDeduction(deduction);
    await this.notifyBuyer(
      r.buyerId,
      'Đã ghi nhận khoản hoàn trả hàng',
      `Yêu cầu #${r.id}: shop đã nhận hàng. Khoản hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ đang chờ chuyển cho bạn.`,
      r.id,
    );
    return this.withDetail(id);
  }

  // ===================== Sàn (Admin, A4 — Codex) =====================

  listDisputes() {
    return this.prisma.returnRequest.findMany({
      where: { status: 'DISPUTED' },
      include: returnInclude,
      orderBy: { updatedAt: 'asc' },
    });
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
    const [order, buyer, shop, buyerReturns, shopReturns, conversation] =
      await Promise.all([
        this.prisma.order.findUniqueOrThrow({
          where: { id: r.orderId },
          select: {
            id: true,
            status: true,
            createdAt: true,
            paymentMethod: true,
            itemsSubtotal: true,
            productDiscount: true,
            comboDiscount: true,
            voucherDiscount: true,
            shippingFee: true,
            shippingDiscount: true,
            totalAmount: true,
            shippingName: true,
            shippingPhone: true,
            shippingAddress: true,
            history: {
              select: { newStatus: true, createdAt: true },
              orderBy: { createdAt: 'asc' },
            },
            shipment: {
              select: {
                trackingCode: true,
                status: true,
                provider: true,
                events: true,
              },
            },
          },
        }),
        this.prisma.user.findUniqueOrThrow({
          where: { id: r.buyerId },
          select: {
            id: true,
            name: true,
            email: true,
            phoneNumber: true,
            createdAt: true,
          },
        }),
        this.prisma.user.findUniqueOrThrow({
          where: { id: r.shopId },
          select: {
            id: true,
            name: true,
            shopName: true,
            email: true,
            phoneNumber: true,
          },
        }),
        this.prisma.returnRequest.groupBy({
          by: ['status'],
          where: { buyerId: r.buyerId },
          _count: { _all: true },
        }),
        this.prisma.returnRequest.groupBy({
          by: ['status'],
          where: { shopId: r.shopId },
          _count: { _all: true },
        }),
        this.prisma.conversation.findUnique({
          where: {
            buyerId_sellerId: { buyerId: r.buyerId, sellerId: r.shopId },
          },
          select: { id: true },
        }),
      ]);
    const buyerOrders = await this.prisma.order.count({
      where: { userId: r.buyerId, deletedAt: null },
    });
    // Số lần shop TỪNG từ chối (kể cả yêu cầu sau đó bị khiếu nại / sàn đảo ngược): có lý do từ chối mà
    // không phải do chính shop duyệt (shop duyệt → approvedAt có, resolvedById trống).
    const shopRejected = await this.prisma.returnRequest.count({
      where: {
        shopId: r.shopId,
        sellerNote: { not: null },
        OR: [{ approvedAt: null }, { resolvedById: { not: null } }],
      },
    });
    // Người mua – shop dùng chung MỘT hội thoại cho mọi đơn → chỉ lấy tin trong khoảng xử lý yêu cầu này
    // (từ lúc gửi yêu cầu đến khi kết thúc). Tin trước đó trả riêng, giao diện ghi rõ và ẩn mặc định.
    const closedAt =
      r.status === 'REFUNDED'
        ? r.refundedAt
        : r.status === 'CANCELLED' || (r.status === 'REJECTED' && r.resolution)
          ? r.updatedAt
          : null;
    const msgSelect = {
      id: true,
      fromUserId: true,
      content: true,
      imageUrl: true,
      createdAt: true,
    } as const;
    const [messages, earlierMessages] = conversation
      ? await Promise.all([
          this.prisma.message.findMany({
            where: {
              conversationId: conversation.id,
              createdAt: {
                gte: r.createdAt,
                ...(closedAt ? { lte: closedAt } : {}),
              },
            },
            select: msgSelect,
            orderBy: { createdAt: 'asc' },
            take: 200,
          }),
          this.prisma.message
            .findMany({
              where: {
                conversationId: conversation.id,
                createdAt: { lt: r.createdAt },
              },
              select: msgSelect,
              orderBy: { createdAt: 'desc' },
              take: 30,
            })
            .then((rows) => rows.reverse()),
        ])
      : [[], []];
    const tally = (
      rows: Array<{ status: string; _count: { _all: number } }>,
    ) => {
      const by = Object.fromEntries(
        rows.map((x) => [x.status, x._count._all]),
      ) as Record<string, number>;
      return {
        total: rows.reduce((s, x) => s + x._count._all, 0),
        rejected: by.REJECTED ?? 0,
        disputed: by.DISPUTED ?? 0,
        refunded: by.REFUNDED ?? 0,
      };
    };
    const deliveredAt =
      [...order.history].reverse().find((h) => h.newStatus === 'DELIVERED')
        ?.createdAt ?? null;
    return {
      ret: r,
      order: {
        id: order.id,
        status: order.status,
        createdAt: order.createdAt,
        deliveredAt,
        paymentMethod: order.paymentMethod,
        itemsSubtotal: order.itemsSubtotal,
        discount:
          order.productDiscount + order.comboDiscount + order.voucherDiscount,
        shippingFee: order.shippingFee - order.shippingDiscount,
        totalAmount: order.totalAmount,
        shippingName: order.shippingName,
        shippingPhone: order.shippingPhone,
        shippingAddress: order.shippingAddress,
        shipment: order.shipment
          ? {
              trackingCode: order.shipment.trackingCode,
              status: order.shipment.status,
              provider: order.shipment.provider,
              events: shipmentEvents(order.shipment.events).map((e) => ({
                status: e.status,
                note: e.note,
                occurredAt: new Date(e.occurredAt),
              })),
            }
          : null,
      },
      buyer: { ...buyer, orders: buyerOrders, returns: tally(buyerReturns) },
      shop: {
        id: shop.id,
        name: shop.shopName || shop.name,
        email: shop.email,
        phoneNumber: shop.phoneNumber,
        returns: { ...tally(shopReturns), rejected: shopRejected },
      },
      messages,
      earlierMessages,
      messagesFrom: r.createdAt,
      messagesTo: closedAt,
    };
  }

  /**
   * AI hỗ trợ phân xử: dựng dữ kiện từ hồ sơ (che email/số điện thoại, không gửi tên, địa chỉ), tính tín hiệu
   * theo luật, rồi nhờ AI tóm tắt và đề xuất. AI không trả lời → trả kết quả theo luật, ghi rõ nguồn.
   */
  async aiReviewForAdmin(id: number, adminId: number) {
    const c = await this.caseForAdmin(id);
    const r = c.ret;
    const deliveredAt = c.order.deliveredAt
      ? new Date(c.order.deliveredAt)
      : null;
    const fromBuyer = c.messages.filter((m) => m.fromUserId === c.buyer.id);
    const facts = {
      reason: r.reason,
      hasBuyerNote: !!r.note?.trim(),
      evidenceCount: Array.isArray(r.images) ? r.images.length : 0,
      shopReplied: !!r.sellerNote?.trim() || !!r.approvedAt,
      shopLate: !r.approvedAt && !r.sellerNote && isShopOverdue(r.createdAt),
      daysAfterDelivery: deliveredAt
        ? Math.floor(
            (r.createdAt.getTime() - deliveredAt.getTime()) / 86_400_000,
          )
        : null,
      buyer: {
        orders: c.buyer.orders,
        returns: c.buyer.returns.total,
        refunded: c.buyer.returns.refunded,
        rejected: c.buyer.returns.rejected,
      },
      shop: {
        returns: c.shop.returns.total,
        rejected: c.shop.returns.rejected,
      },
      messages: {
        fromBuyer: fromBuyer.length,
        fromShop: c.messages.length - fromBuyer.length,
      },
    };
    const signals = disputeSignals(facts);
    const ruleSuggest = ruleSuggestion(signals);
    // Gửi cho AI bằng nhãn tiếng Việt và giờ Việt Nam để câu trả lời khớp giao diện, không lộ mã nội bộ.
    const caseFacts = {
      request: {
        status: viLabel(r.status),
        reason: viLabel(r.reason),
        buyerNote: r.note ? maskContact(r.note) : null,
        shopReply: r.sellerNote ? maskContact(r.sellerNote) : null,
        disputeNote: r.disputeNote ? maskContact(r.disputeNote) : null,
        disputedBy: viLabel(r.disputedBy ?? 'BUYER'),
        shopDisputeNote: r.shopDisputeNote
          ? maskContact(r.shopDisputeNote)
          : null,
        shopEvidenceCount: r.shopDisputeImages?.length ?? 0,
        evidenceCount: facts.evidenceCount,
        refundAmount: r.refundAmount,
        items: r.items.map((i) => ({
          product: i.productName,
          variant: i.skuValue,
          quantity: i.quantity,
          refund: i.refund,
        })),
        createdAt: vnTime(r.createdAt),
      },
      order: {
        status: viLabel(c.order.status),
        paymentMethod: viLabel(c.order.paymentMethod),
        totalAmount: c.order.totalAmount,
        createdAt: vnTime(c.order.createdAt),
        deliveredAt: vnTime(c.order.deliveredAt),
        shipmentEvents: (c.order.shipment?.events ?? []).map((e) => ({
          status: e.status,
          note: e.note,
          at: vnTime(e.occurredAt),
        })),
      },
      buyerHistory: facts.buyer,
      shopHistory: facts.shop,
      messages: c.messages.slice(-40).map((m) => ({
        from: m.fromUserId === c.buyer.id ? 'người mua' : 'shop',
        text: maskContact((m.content ?? '').slice(0, 300)),
        hasImage: !!m.imageUrl,
        at: vnTime(m.createdAt),
      })),
      signals: signals.map((x) => ({
        leaning: viLabel(x.leaning),
        text: x.text,
      })),
      ruleSuggestion: ruleSuggest,
    };
    const ai = await this.ai
      .reviewReturnDispute(adminId, caseFacts)
      .catch((err: unknown) => {
        this.logger.warn(
          `AI phân xử trả hàng #${id} lỗi: ${err instanceof Error ? err.message : String(err)}`,
        );
        return null;
      });
    const base = { signals, generatedAt: new Date() };
    if (ai) return { ...base, source: 'AI' as const, ...ai };
    return {
      ...base,
      source: 'RULES' as const,
      model: 'rules',
      suggestion: ruleSuggest as DisputeSuggestion,
      summary:
        'AI chưa khả dụng nên chỉ có tín hiệu tính theo luật. Admin đọc hồ sơ và các tín hiệu dưới đây để quyết định.',
      conflicts: [] as string[],
      reasons: signals
        .filter((x) => x.leaning !== 'NEUTRAL')
        .map((x) => x.text),
      checks: [
        'Xem ảnh/video minh chứng của người mua.',
        'Đọc tin nhắn giữa hai bên trong thời gian xử lý yêu cầu.',
      ],
    };
  }

  // ===================== Hệ thống tự động =====================

  onModuleInit() {
    this.jobs.register('returns:overdue-notice', async (payload) => {
      await this.sendOverdueNotice((payload as { returnId: number }).returnId);
    });
    this.jobs.registerRecurring(
      'returns:overdue-scan',
      30 * 60_000,
      async () => {
        await this.scanOverdue();
      },
    );
  }

  /**
   * Shop quá SHOP_RESPONSE_HOURS giờ chưa phản hồi: KHÔNG tự chuyển sàn, mà báo người mua rằng họ có thể
   * khiếu nại (nút hiện trong chi tiết đơn) và nhắc shop. Mỗi yêu cầu chỉ báo một lần (dedupeKey theo yêu cầu).
   */
  async scanOverdue(now = new Date()) {
    const due = new Date(now.getTime() - SHOP_RESPONSE_HOURS * 3_600_000);
    const from = new Date(
      due.getTime() - OVERDUE_NOTICE_WINDOW_HOURS * 3_600_000,
    );
    const stale = await this.prisma.returnRequest.findMany({
      where: { status: 'REQUESTED', createdAt: { lt: due, gte: from } },
      select: { id: true },
      take: 200,
    });
    let queued = 0;
    for (const r of stale) {
      if (
        await this.jobs.enqueue(
          'returns:overdue-notice',
          { returnId: r.id },
          { dedupeKey: `return-overdue:${r.id}`, maxAttempts: 3 },
        )
      )
        queued++;
    }
    if (queued)
      this.logger.log(`Báo quá hạn phản hồi cho ${queued} yêu cầu trả hàng`);
    return queued;
  }

  private async sendOverdueNotice(returnId: number) {
    const r = await this.prisma.returnRequest.findUnique({
      where: { id: returnId },
      select: {
        id: true,
        status: true,
        orderId: true,
        shopId: true,
        buyerId: true,
      },
    });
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
  async resolveDispute(
    id: number,
    decision: 'APPROVE_RETURN' | 'REJECT',
    adminId: number,
    note: string,
  ) {
    const r = await this.mustGet(id, {});
    if (r.status !== 'DISPUTED')
      throw new BadRequestException('Yêu cầu không ở trạng thái khiếu nại.');
    const byShop = r.disputedBy === 'SHOP';
    const verdict = note.trim();
    if (
      decision === 'APPROVE_RETURN' &&
      byShop &&
      r.disputedFrom === 'SHIPPING_BACK'
    ) {
      // UC25: shop khiếu nại hàng trả về nhưng sàn xác định người mua đúng → quay lại bước shop nhận hàng và hoàn tiền.
      await this.move(r, 'SHIPPING_BACK', {
        resolution: verdict,
        resolvedById: adminId,
      });
      await this.notifyShop(
        r.shopId,
        'Sàn không chấp nhận khiếu nại của shop',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}. Shop xác nhận đã nhận hàng để hoàn tiền cho người mua.`,
        r.id,
      );
      await this.notifyBuyer(
        r.buyerId,
        'Sàn đứng về phía bạn',
        `Yêu cầu #${r.id}: ${verdict}. Shop sẽ xác nhận nhận hàng và hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ cho bạn.`,
        r.id,
      );
    } else if (decision === 'APPROVE_RETURN' && isNoGoodsReason(r.reason)) {
      await this.refundWithoutReturn(r, adminId, {
        resolution: verdict,
        resolvedById: adminId,
      });
      await this.notifyBuyer(
        r.buyerId,
        'Sàn chấp nhận khiếu nại',
        `Yêu cầu #${r.id}: sàn xác nhận bạn chưa nhận được hàng. Khoản hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ đang chờ chuyển cho bạn.`,
        r.id,
      );
      await this.notifyShop(
        r.shopId,
        byShop
          ? 'Sàn không chấp nhận khiếu nại của shop'
          : 'Sàn chấp nhận khiếu nại chưa nhận được hàng',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}`,
        r.id,
      );
    } else if (decision === 'APPROVE_RETURN') {
      const code = `RT${String(r.id).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
      await this.move(r, 'APPROVED', {
        resolution: verdict,
        resolvedById: adminId,
        returnTrackingCode: code,
        approvedAt: new Date(),
      });
      await this.notifyBuyer(
        r.buyerId,
        byShop ? 'Sàn chấp nhận yêu cầu trả hàng' : 'Sàn chấp nhận khiếu nại',
        `Yêu cầu #${r.id}: đóng gói, ghi mã gửi trả ${code} lên kiện, gửi về shop rồi bấm "Đã gửi hàng về shop" trong chi tiết đơn.`,
        r.id,
      );
      await this.notifyShop(
        r.shopId,
        byShop
          ? 'Sàn không chấp nhận khiếu nại của shop'
          : 'Sàn chấp nhận khiếu nại trả hàng',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}`,
        r.id,
      );
    } else {
      // Từ chối trả hàng: người mua khiếu nại thì giữ quyết định của shop; shop khiếu nại thì shop thắng.
      await this.move(r, 'REJECTED', {
        resolution: verdict,
        resolvedById: adminId,
      });
      await this.notifyBuyer(
        r.buyerId,
        byShop
          ? 'Sàn chấp nhận khiếu nại của shop'
          : 'Sàn giữ quyết định từ chối',
        `Yêu cầu #${r.id}: ${verdict}`,
        r.id,
      );
      if (byShop) {
        await this.notifyShop(
          r.shopId,
          'Sàn chấp nhận khiếu nại của shop',
          `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}`,
          r.id,
        );
      }
    }
    return this.withDetail(id);
  }

  /**
   * Đánh dấu một khoản hoàn đã chuyển cho người mua, kèm mã giao dịch để đối soát.
   * COD: shop tự chuyển khoản nên shop đánh dấu. VNPAY: sàn hoàn qua cổng nên sàn (admin) đánh dấu.
   * Chỉ chuyển PENDING → COMPLETED một lần (cập nhật có điều kiện), không đụng tới ví vì ví đã trừ khi nhận hàng.
   */
  async markRefundPaid(
    id: number,
    refundId: number,
    by: { kind: 'SHOP'; shopId: number } | { kind: 'ADMIN' },
    actorId: number,
    reference: string,
    note?: string,
  ) {
    const r = await this.mustGet(
      id,
      by.kind === 'SHOP' ? { shopId: by.shopId } : {},
    );
    const refund = r.refunds.find((x) => x.id === refundId);
    if (!refund)
      throw new NotFoundException('Không tìm thấy khoản hoàn của yêu cầu này.');
    // COD: shop chuyển khoản hoàn. VNPAY/VietQR: tiền nằm ở tài khoản sàn nên sàn hoàn.
    const platform = isPlatformPaid(refund.method);
    if ((by.kind === 'SHOP') === platform) {
      throw new BadRequestException(
        platform
          ? 'Đơn thanh toán trực tuyến (VNPAY/VietQR) do sàn hoàn tiền, shop không đánh dấu được.'
          : 'Đơn COD do shop chuyển khoản hoàn, sàn không đánh dấu thay.',
      );
    }
    if (refund.status !== 'PENDING')
      throw new ConflictException(
        'Khoản hoàn này đã được đánh dấu chuyển tiền.',
      );
    const ref = reference.trim();
    const set = await this.prisma.refundRecord.updateMany({
      where: { id: refundId, returnId: id, status: 'PENDING' },
      data: {
        status: 'COMPLETED',
        reference: ref,
        paidAt: new Date(),
        paidById: actorId,
        ...(note?.trim()
          ? {
              note: `${refund.note ?? ''}${refund.note ? ' · ' : ''}${note.trim()}`,
            }
          : {}),
      },
    });
    if (set.count !== 1)
      throw new ConflictException(
        'Khoản hoàn vừa được cập nhật, vui lòng tải lại.',
      );
    const who = by.kind === 'SHOP' ? 'Shop' : 'Sàn';
    await this.notifyBuyer(
      r.buyerId,
      'Đã chuyển tiền hoàn',
      `Yêu cầu #${r.id}: ${who} đã chuyển ${refund.amount.toLocaleString('vi-VN')}đ cho bạn, mã giao dịch ${ref}.`,
      r.id,
    );
    if (by.kind === 'ADMIN')
      await this.notifyShop(
        r.shopId,
        'Sàn đã hoàn tiền cho người mua',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${refund.amount.toLocaleString('vi-VN')}đ, mã ${ref}.`,
        r.id,
      );
    return this.withDetail(id);
  }

  // ===================== nội bộ =====================

  /**
   * Hoàn tiền không cần gửi trả (chưa nhận được hàng): chuyển thẳng sang RECEIVED rồi ghi hoàn như luồng
   * nhận hàng, trong một transaction, cập nhật có điều kiện theo trạng thái hiện tại. Không nhập kho.
   */
  private async refundWithoutReturn(
    r: {
      id: number;
      orderId: number;
      shopId: number;
      status: ReturnStatus;
      refundAmount: number;
    },
    actorId: number,
    data: Prisma.ReturnRequestUpdateManyMutationInput,
  ) {
    if (!canMove(r.status, 'APPROVED'))
      throw new BadRequestException(
        `Không chuyển được yêu cầu từ ${r.status} sang hoàn tiền.`,
      );
    const now = new Date();
    const deduction = await this.prisma.$transaction(async (tx) => {
      const set = await tx.returnRequest.updateMany({
        where: { id: r.id, status: r.status },
        data: { ...data, status: 'RECEIVED', approvedAt: now, receivedAt: now },
      });
      if (set.count !== 1)
        throw new ConflictException(
          'Yêu cầu vừa được cập nhật, vui lòng tải lại.',
        );
      return this.refund(tx, { ...r, status: 'RECEIVED' }, actorId);
    });
    this.notifyWalletDeduction(deduction);
  }

  /** Trả về số tiền đã trừ ví shop (nếu có) để báo biến động số dư sau khi commit (UC36). */
  private async refund(
    tx: Tx,
    r: {
      id: number;
      orderId: number;
      shopId: number;
      status: string;
      refundAmount: number;
    },
    actorId: number,
  ): Promise<WalletDeduction | null> {
    let deduction: WalletDeduction | null = null;
    const order = await tx.order.findUniqueOrThrow({
      where: { id: r.orderId },
      select: { paymentMethod: true },
    });
    await tx.refundRecord.create({
      data: {
        orderId: r.orderId,
        returnId: r.id,
        amount: r.refundAmount,
        // COD: shop chuyển trả người mua; VNPAY: chờ hoàn qua cổng (đối soát ở màn tài chính)
        method: isPlatformPaid(order.paymentMethod)
          ? order.paymentMethod
          : 'COD_TRANSFER',
        status: 'PENDING',
        note: `Hoàn trả hàng một phần #${r.id}`,
        createdById: actorId,
      },
    });
    // Trừ phần shop đã thực nhận của khoản hoàn (khoản hoàn − phí sàn tương ứng), idempotent theo yêu cầu trả,
    // và không bao giờ trừ quá phần doanh thu của đơn còn trong ví.
    const wallet = await this.wallets.lockForUpdate(r.shopId, tx);
    const exists = await tx.walletTransaction.findFirst({
      where: {
        walletId: wallet.id,
        referenceType: 'RETURN',
        referenceId: r.id,
      },
    });
    if (!exists) {
      const remaining = await this.wallets.orderRevenueRemaining(
        wallet.id,
        r.orderId,
        tx,
      );
      const net = Math.min(sellerNet(r.refundAmount), remaining);
      if (net > 0) {
        const balanceAfter = wallet.balance - net;
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: balanceAfter },
        });
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,
            type: 'REFUND',
            amount: -net,
            balanceAfter,
            referenceType: 'RETURN',
            referenceId: r.id,
            note: `Hoàn trả hàng #${r.id} của đơn #${r.orderId}`,
          },
        });
        deduction = {
          shopId: r.shopId,
          orderId: r.orderId,
          returnId: r.id,
          amount: net,
          balanceAfter,
        };
      }
    }
    const set = await tx.returnRequest.updateMany({
      where: { id: r.id, status: 'RECEIVED' },
      data: { status: 'REFUNDED', refundedAt: new Date() },
    });
    if (set.count !== 1)
      throw new ConflictException(
        'Yêu cầu vừa được cập nhật, vui lòng tải lại.',
      );
    return deduction;
  }

  /** UC36: báo shop ví bị trừ do hoàn tiền trả hàng (trong ứng dụng + email). */
  private notifyWalletDeduction(d: WalletDeduction | null) {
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

  private async move(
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

  private async mustGet(
    id: number,
    scope: { buyerId?: number; shopId?: number },
  ) {
    const r = await this.prisma.returnRequest.findFirst({
      where: { id, ...scope },
      include: returnInclude,
    });
    if (!r) throw new NotFoundException('Không tìm thấy yêu cầu trả hàng.');
    return r;
  }

  private async withDetail(id: number) {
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

  private async loadOrder(
    db: Tx | PrismaService,
    orderId: number,
    buyerId: number,
  ) {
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

  private findRejected(db: Tx | PrismaService, orderId: number) {
    return db.returnRequest.findFirst({
      where: { orderId, status: 'REJECTED' },
      select: { id: true, resolution: true },
      orderBy: { id: 'desc' },
    });
  }

  private async heldQuantities(db: Tx | PrismaService, orderId: number) {
    const rows = await db.returnItem.groupBy({
      by: ['snapshotId'],
      where: { request: { orderId, status: { in: [...HOLDING_STATUSES] } } },
      _sum: { quantity: true },
    });
    return new Map<number, number>(
      rows.map((r) => [r.snapshotId, r._sum.quantity ?? 0] as [number, number]),
    );
  }

  private async notifyShop(
    shopId: number,
    title: string,
    message: string,
    id: number,
  ) {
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

  private async notifyBuyer(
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
}
