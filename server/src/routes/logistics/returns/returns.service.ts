import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  buildReturnLines,
  OPEN_STATUSES,
  isNoGoodsReason,
  isShopOverdue,
  notReceivedRequest,
  RETURN_WINDOW_DAYS,
  SHOP_RESPONSE_HOURS,
  withinWindow,
} from './returns.core.js';
import { ReturnsSupportService } from './returns-support.service.js';
import { CreateReturnInput, returnInclude } from './returns.types.js';

/**
 * Trả hàng một phần (GĐ8). Người mua chọn dòng + số lượng trong 7 ngày kể từ khi giao; shop duyệt/từ chối
 * (duyệt cấp vận đơn chiều về mô phỏng), nhận hàng và chọn nhập lại kho / loại bỏ từng dòng; hệ thống tính
 * tiền hoàn từ giá snapshot, ghi `RefundRecord` và trừ doanh thu của shop. Từ chối → người mua khiếu nại,
 * sàn phân xử (`resolveDispute`, Admin A4 — Codex).
 */
@Injectable()
export class ReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly support: ReturnsSupportService,
  ) {}

  // ===================== Người mua =====================

  /** Đơn của người mua còn trả được: dòng, số lượng còn lại, hạn. */
  async eligibility(orderId: number, buyerId: number) {
    const order = await this.support.loadOrder(this.prisma, orderId, buyerId);
    const held = await this.support.heldQuantities(this.prisma, orderId);
    const open = await this.prisma.returnRequest.findFirst({
      where: { orderId, status: { in: [...OPEN_STATUSES] } },
      select: { id: true, status: true },
    });
    const rejected = await this.support.findRejected(this.prisma, orderId);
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
      const order = await this.support.loadOrder(tx, dto.orderId, buyerId);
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
      const rejected = await this.support.findRejected(tx, dto.orderId);
      if (rejected) {
        throw new BadRequestException(
          rejected.resolution
            ? 'Sàn đã kết luận giữ quyết định từ chối, đơn này không thể yêu cầu trả hàng lại.'
            : 'Yêu cầu trả hàng của đơn này đã bị từ chối — hãy khiếu nại lên sàn thay vì gửi yêu cầu mới.',
        );
      }
      const held = await this.support.heldQuantities(tx, dto.orderId);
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
    await this.support.notifyShop(
      created.shopId,
      isNoGoodsReason(created.reason)
        ? 'Người mua báo chưa nhận được hàng'
        : 'Yêu cầu trả hàng mới',
      isNoGoodsReason(created.reason)
        ? `Đơn #${created.orderId}: người mua báo chưa nhận được hàng, đề nghị hoàn ${created.refundAmount.toLocaleString('vi-VN')}đ. Kiểm tra với đơn vị vận chuyển rồi đồng ý hoàn tiền hoặc từ chối kèm lý do.`
        : `Đơn #${created.orderId}: người mua muốn trả ${created.items.length} dòng, hoàn ${created.refundAmount.toLocaleString('vi-VN')}đ.`,
      created.id,
    );
    return this.support.withDetail(created.id);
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
    const r = await this.support.mustGet(id, { buyerId });
    await this.support.move(r, 'CANCELLED', {});
    return this.support.withDetail(id);
  }

  /** Người mua báo đã gửi hàng về (theo mã vận đơn chiều về shop cấp). */
  async markShipped(id: number, buyerId: number) {
    const r = await this.support.mustGet(id, { buyerId });
    await this.support.move(r, 'SHIPPING_BACK', {});
    await this.support.notifyShop(
      r.shopId,
      'Người mua đã gửi hàng trả',
      `Yêu cầu #${r.id} (đơn #${r.orderId}) đang trên đường về shop, mã ${r.returnTrackingCode ?? '—'}.`,
      r.id,
    );
    return this.support.withDetail(id);
  }

  /** Người mua khiếu nại khi shop từ chối (trong hạn trả hàng). */
  async dispute(id: number, buyerId: number, note: string) {
    const r = await this.support.mustGet(id, { buyerId });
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
    await this.support.move(r, 'DISPUTED', {
      disputeNote: note.trim(),
      disputedBy: 'BUYER',
      disputedFrom: r.status,
    });
    return this.support.withDetail(id);
  }

  // ===================== Shop =====================

  // ===================== Sàn (Admin, A4 — Codex) =====================

  // ===================== Hệ thống tự động =====================

  // ===================== nội bộ =====================
}
