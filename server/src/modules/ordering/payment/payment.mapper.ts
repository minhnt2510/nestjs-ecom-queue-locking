import {
  Prisma,
  PaymentIntentStatus,
} from '../../../../generated/prisma/client.js';

export const PAYMENT_INCLUDE = {
  items: true,
  orders: { select: { id: true } },
} satisfies Prisma.PaymentIntentInclude;

export function toPaymentResponse(payment: {
  id: number;
  status: PaymentIntentStatus;
  amount: number;
  expiresAt: Date;
  checkoutUrl: string | null;
  qrDataUrl?: string | null;
  transferContent?: string | null;
  receivingAccountNo?: string | null;
  receivingAccountName?: string | null;
  receivingBankBin?: string | null;
  failureReason: string | null;
  items: unknown[];
  orders?: Array<{ id: number }> | null;
}) {
  return {
    id: payment.id,
    status: payment.status,
    amount: payment.amount,
    expiresAt: payment.expiresAt,
    checkoutUrl: payment.checkoutUrl,
    qrDataUrl: payment.qrDataUrl ?? null,
    transferContent: payment.transferContent ?? null,
    receivingAccountNo: payment.receivingAccountNo ?? null,
    receivingAccountName: payment.receivingAccountName ?? null,
    receivingBankBin: payment.receivingBankBin ?? null,
    orderId: payment.orders?.[0]?.id ?? null,
    orderIds: payment.orders?.map((o) => o.id) ?? [],
    failureReason: payment.failureReason,
    items: payment.items,
  };
}

/** Số tiền admin cần hoàn lúc này và số đã hoàn của một giao dịch. */
export function refundSummary(
  row: {
    status: PaymentIntentStatus;
    amount: number;
    receivedAmount: number | null;
    orders: Array<{ id: number }>;
  },
  refunds: Array<{ orderId: number; amount: number; status: string }>,
) {
  const ids = new Set(row.orders.map((o) => o.id));
  const mine = refunds.filter((r) => ids.has(r.orderId));
  const sum = (status: string) =>
    mine.filter((r) => r.status === status).reduce((s, r) => s + r.amount, 0);
  const pending = sum('PENDING');
  const done = sum('COMPLETED');
  const whole = row.receivedAmount ?? row.amount;
  return {
    // Không có khoản hoàn cấp đơn (thanh toán trễ sau hết hạn, dữ liệu cũ): hoàn cả giao dịch.
    refundAmount:
      row.status === 'REFUND_REQUIRED' ? (mine.length ? pending : whole) : 0,
    refundedAmount: row.status === 'REFUNDED' && !mine.length ? whole : done,
    refundOrderIds: mine
      .filter((r) => r.status === 'PENDING')
      .map((r) => r.orderId),
  };
}
