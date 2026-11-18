import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PaymentIntentStatus } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import {
  PAYMENT_INCLUDE,
  pendingRefundOrders,
  refundSummary,
  toPaymentResponse,
} from './payment.mapper.js';
import { isPlatformPaid } from './gateways/vietqr.js';

/**
 * Hoàn tiền giao dịch trả trước. Giao dịch nhiều shop chỉ hoàn phần của các đơn bị hủy:
 * đơn chờ hoàn = đơn bị hủy sau lần hoàn gần nhất (`PaymentIntent.refundedAt`).
 */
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
    return rows.map((row) => ({
      ...toPaymentResponse(row),
      ...refundSummary(row),
    }));
  }

  /**
   * Admin xác nhận đã chuyển hoàn các đơn đang chờ. Còn đơn chưa hủy thì giao dịch về PAID;
   * mọi đơn đã hủy (hoặc không có đơn) → REFUNDED.
   */
  async markRefunded(id: number, _note: string, _reviewerId: number) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentIntent" WHERE id = ${id} FOR UPDATE`;
      const payment = await tx.paymentIntent.findUnique({
        where: { id },
        include: PAYMENT_INCLUDE,
      });
      if (!payment)
        throw new NotFoundException('Không tìm thấy giao dịch thanh toán.');
      if (payment.status !== 'REFUND_REQUIRED') {
        throw new BadRequestException(
          'Giao dịch này không ở trạng thái chờ hoàn tiền.',
        );
      }
      const allCancelled = payment.orders.every(
        (o) => o.status === 'CANCELLED',
      );
      await tx.paymentIntent.update({
        where: { id },
        data: {
          status: allCancelled ? 'REFUNDED' : 'PAID',
          refundedAt: new Date(),
        },
      });
    });
    const row = await this.prisma.paymentIntent.findUniqueOrThrow({
      where: { id },
      include: PAYMENT_INCLUDE,
    });
    return { ...toPaymentResponse(row), ...refundSummary(row) };
  }

  /**
   * Đơn trả trước bị hủy: đưa giao dịch vào hàng đợi hoàn tiền của admin.
   * Số tiền cần hoàn tính từ các đơn đã hủy (xem `refundSummary`). Idempotent.
   */
  async requireRefundForOrder(orderId: number, _reason: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { paymentMethod: true, paymentIntentId: true },
    });
    if (!order?.paymentIntentId || !isPlatformPaid(order.paymentMethod)) return;
    const intentId = order.paymentIntentId;
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "PaymentIntent" WHERE id = ${intentId} FOR UPDATE`;
      const intent = await tx.paymentIntent.findUnique({
        where: { id: intentId },
        include: PAYMENT_INCLUDE,
      });
      // Chỉ giao dịch đã nhận tiền mới có gì để hoàn.
      if (
        !intent ||
        (intent.status !== 'PAID' && intent.status !== 'REFUND_REQUIRED')
      )
        return;
      if (!pendingRefundOrders(intent.orders, intent.refundedAt).length) return;
      await tx.paymentIntent.update({
        where: { id: intentId },
        data: { status: 'REFUND_REQUIRED' },
      });
    });
  }
}
