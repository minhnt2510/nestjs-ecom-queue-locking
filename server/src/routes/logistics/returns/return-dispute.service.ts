import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ReturnStatus } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { shipmentEvents } from '../../../shared/shipping/shipment-events.js';
import { AiService } from '../../ai-services/ai/ai.service.js';
import {
  disputeSignals,
  maskContact,
  ruleSuggestion,
  viLabel,
  vnTime,
  type DisputeSuggestion,
} from './dispute-signals.js';
import { isNoGoodsReason, isShopOverdue } from './returns.core.js';
import { ReturnRefundService } from './return-refund.service.js';
import { ReturnsSupportService } from './returns-support.service.js';
import { returnInclude } from './returns.types.js';

/** Tranh chấp trả hàng phía sàn: danh sách, hồ sơ vụ việc, AI rà soát, phán quyết. */
@Injectable()
export class ReturnDisputeService {
  private readonly logger = new Logger(ReturnDisputeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly refunds: ReturnRefundService,
    private readonly support: ReturnsSupportService,
  ) {}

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
    return Promise.all(rows.map((r) => this.support.withDetail(r.id)));
  }

  async detailForAdmin(id: number) {
    await this.support.mustGet(id, {});
    return this.support.withDetail(id);
  }

  /**
   * Hồ sơ phân xử đầy đủ cho admin: yêu cầu + đơn hàng (tiền, giao hàng, hành trình vận đơn) + hai bên
   * (kèm lịch sử trả hàng để nhận diện lạm dụng / shop hay từ chối) + tin nhắn giữa người mua và shop.
   */
  async caseForAdmin(id: number) {
    await this.support.mustGet(id, {});
    const r = await this.support.withDetail(id);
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
    const r = await this.support.mustGet(id, {});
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
      await this.support.move(r, 'SHIPPING_BACK', {
        resolution: verdict,
        resolvedById: adminId,
      });
      await this.support.notifyShop(
        r.shopId,
        'Sàn không chấp nhận khiếu nại của shop',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}. Shop xác nhận đã nhận hàng để hoàn tiền cho người mua.`,
        r.id,
      );
      await this.support.notifyBuyer(
        r.buyerId,
        'Sàn đứng về phía bạn',
        `Yêu cầu #${r.id}: ${verdict}. Shop sẽ xác nhận nhận hàng và hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ cho bạn.`,
        r.id,
      );
    } else if (decision === 'APPROVE_RETURN' && isNoGoodsReason(r.reason)) {
      await this.refunds.refundWithoutReturn(r, adminId, {
        resolution: verdict,
        resolvedById: adminId,
      });
      await this.support.notifyBuyer(
        r.buyerId,
        'Sàn chấp nhận khiếu nại',
        `Yêu cầu #${r.id}: sàn xác nhận bạn chưa nhận được hàng. Khoản hoàn ${r.refundAmount.toLocaleString('vi-VN')}đ đang chờ chuyển cho bạn.`,
        r.id,
      );
      await this.support.notifyShop(
        r.shopId,
        byShop
          ? 'Sàn không chấp nhận khiếu nại của shop'
          : 'Sàn chấp nhận khiếu nại chưa nhận được hàng',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}`,
        r.id,
      );
    } else if (decision === 'APPROVE_RETURN') {
      const code = `RT${String(r.id).padStart(6, '0')}${randomUUID().slice(0, 4).toUpperCase()}`;
      await this.support.move(r, 'APPROVED', {
        resolution: verdict,
        resolvedById: adminId,
        returnTrackingCode: code,
        approvedAt: new Date(),
      });
      await this.support.notifyBuyer(
        r.buyerId,
        byShop ? 'Sàn chấp nhận yêu cầu trả hàng' : 'Sàn chấp nhận khiếu nại',
        `Yêu cầu #${r.id}: đóng gói, ghi mã gửi trả ${code} lên kiện, gửi về shop rồi bấm "Đã gửi hàng về shop" trong chi tiết đơn.`,
        r.id,
      );
      await this.support.notifyShop(
        r.shopId,
        byShop
          ? 'Sàn không chấp nhận khiếu nại của shop'
          : 'Sàn chấp nhận khiếu nại trả hàng',
        `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}`,
        r.id,
      );
    } else {
      // Từ chối trả hàng: người mua khiếu nại thì giữ quyết định của shop; shop khiếu nại thì shop thắng.
      await this.support.move(r, 'REJECTED', {
        resolution: verdict,
        resolvedById: adminId,
      });
      await this.support.notifyBuyer(
        r.buyerId,
        byShop
          ? 'Sàn chấp nhận khiếu nại của shop'
          : 'Sàn giữ quyết định từ chối',
        `Yêu cầu #${r.id}: ${verdict}`,
        r.id,
      );
      if (byShop) {
        await this.support.notifyShop(
          r.shopId,
          'Sàn chấp nhận khiếu nại của shop',
          `Yêu cầu #${r.id} (đơn #${r.orderId}): ${verdict}`,
          r.id,
        );
      }
    }
    return this.support.withDetail(id);
  }
}
