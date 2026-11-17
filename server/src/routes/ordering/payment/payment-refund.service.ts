import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentIntentStatus } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  PAYMENT_INCLUDE,
  refundSummary,
  toPaymentResponse,
} from './payment.mapper.js';
import { intentStateAfterRefunds, orderRefundAmount } from './refund-plan.js';
import { isPlatformPaid, PLATFORM_PAID_METHODS } from './gateways/vietqr.js';

/** Hoàn tiền giao dịch trả trước: ghi khoản hoàn theo từng đơn và hàng đợi hoàn tiền của admin. */
@Injectable()
export class PaymentRefundService {
  constructor(private readonly prisma: PrismaService) {}

  async findManage(status?: string) {
    const where =
      status &&
      Object.values(PaymentIntentStatus).includes(status as PaymentIntentStatus)
        ? { status: status as PaymentIntentStatus }
        : {};
    const rows = await this.prisma.paymentIntent.findMany({
      where,
      include: {
        ...PAYMENT_INCLUDE,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const refunds = await this.orderRefunds(
      rows.flatMap((row) => row.orders.map((o) => o.id)),
    );
    return rows.map((row) => ({
      ...toPaymentResponse(row),
      ...refundSummary(row, refunds),
    }));
  }

  /**
   * Admin xác nhận đã hoàn tiền qua VNPAY. Giao dịch nhiều shop: chỉ các khoản hoàn cấp đơn đang chờ
   * (đơn bị hủy/trả) được đánh dấu đã chuyển; các đơn còn lại vẫn chạy nên giao dịch quay về PAID.
   * Giao dịch không có khoản hoàn cấp đơn (thanh toán đến sau khi QR hết hạn, dữ liệu cũ) → hoàn cả giao dịch.
   */
  async markRefunded(id: number, note: string, reviewerId: number) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentIntent" WHERE id = ${id} FOR UPDATE`;
      const payment = await tx.paymentIntent.findUnique({
        where: { id },
        include: { orders: { select: { id: true } } },
      });
      if (!payment)
        throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
      if (payment.status !== 'REFUND_REQUIRED') {
        throw new BadRequestException(
          'Giao dịch này không ở trạng thái chờ hoàn tiền.',
        );
      }
      const orderIds = payment.orders.map((o) => o.id);
      const now = new Date();
      const pending = orderIds.length
        ? await tx.refundRecord.findMany({
            where: {
              orderId: { in: orderIds },
              returnId: null,
              method: { in: [...PLATFORM_PAID_METHODS] },
              status: 'PENDING',
            },
          })
        : [];
      if (pending.length) {
        await tx.refundRecord.updateMany({
          where: { id: { in: pending.map((r) => r.id) }, status: 'PENDING' },
          data: { status: 'COMPLETED', paidAt: now, paidById: reviewerId },
        });
      }
      const done = pending.length
        ? await tx.refundRecord.findMany({
            where: {
              orderId: { in: orderIds },
              returnId: null,
              method: { in: [...PLATFORM_PAID_METHODS] },
              status: 'COMPLETED',
            },
            select: { orderId: true },
          })
        : [];
      // Không có khoản hoàn cấp đơn nào: luồng cũ, hoàn cả giao dịch.
      const next = pending.length
        ? intentStateAfterRefunds({
            orderIds,
            fullyRefundedOrderIds: done.map((r) => r.orderId),
            pendingCount: 0,
          })
        : 'REFUNDED';
      await tx.paymentIntent.update({
        where: { id },
        data: {
          status: next,
          refundedAt: now,
          refundReviewedById: reviewerId,
          refundNote: note,
        },
      });
    });
    const row = await this.prisma.paymentIntent.findUniqueOrThrow({
      where: { id },
      include: PAYMENT_INCLUDE,
    });
    const refunds = await this.orderRefunds(row.orders.map((o) => o.id));
    return { ...toPaymentResponse(row), ...refundSummary(row, refunds) };
  }

  /**
   * Đơn VNPAY bị hủy/trả: ghi một khoản hoàn cho riêng đơn đó (RefundRecord, method VNPAY) và đưa giao dịch
   * vào hàng đợi hoàn tiền của admin. Trước đây cả giao dịch bị đánh dấu chờ hoàn, nên hủy 1 đơn trong
   * giỏ nhiều shop sẽ làm admin hoàn luôn tiền của các đơn shop khác vẫn đang giao.
   * Idempotent: gọi lại cho cùng đơn không tạo thêm khoản hoàn.
   */
  async requireRefundForOrder(orderId: number, reason: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        totalAmount: true,
        paymentMethod: true,
        paymentIntentId: true,
      },
    });
    if (!order?.paymentIntentId || !isPlatformPaid(order.paymentMethod)) return;
    const intentId = order.paymentIntentId;
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentIntent" WHERE id = ${intentId} FOR UPDATE`;
      const intent = await tx.paymentIntent.findUnique({
        where: { id: intentId },
        select: { status: true },
      });
      // Chỉ giao dịch đã nhận tiền mới có gì để hoàn.
      if (
        !intent ||
        (intent.status !== 'PAID' && intent.status !== 'REFUND_REQUIRED')
      )
        return;
      const existing = await tx.refundRecord.findFirst({
        where: { orderId, returnId: null, method: order.paymentMethod },
      });
      if (existing) return;
      const recorded = await tx.refundRecord.aggregate({
        where: { orderId },
        _sum: { amount: true },
      });
      const amount = orderRefundAmount(
        order.totalAmount,
        recorded._sum.amount ?? 0,
      );
      if (amount <= 0) return;
      await tx.refundRecord.create({
        data: {
          orderId,
          amount,
          method: order.paymentMethod,
          status: 'PENDING',
          note: `Đơn #${orderId}: ${reason}`,
        },
      });
      await tx.paymentIntent.update({
        where: { id: intentId },
        data: { status: 'REFUND_REQUIRED', failureReason: reason },
      });
    });
  }

  /** Khoản hoàn cấp đơn (không gắn yêu cầu trả hàng) của các đơn VNPAY. */
  private orderRefunds(orderIds: number[]) {
    if (!orderIds.length)
      return Promise.resolve(
        [] as Array<{ orderId: number; amount: number; status: string }>,
      );
    return this.prisma.refundRecord.findMany({
      where: {
        orderId: { in: orderIds },
        returnId: null,
        method: { in: [...PLATFORM_PAID_METHODS] },
      },
      select: { orderId: true, amount: true, status: true },
    });
  }
}
