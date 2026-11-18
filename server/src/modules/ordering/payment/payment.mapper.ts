import {
  Prisma,
  PaymentIntentStatus,
} from '../../../../generated/prisma/client.js';
import { checkoutItems } from '../../../domain/payments/checkout-snapshot.js';
import { vietQrImageUrl } from './gateways/vietqr.js';

/** Đơn của giao dịch kèm mốc bị hủy (để biết đơn nào cần hoàn tiền). */
export const PAYMENT_INCLUDE = {
  orders: {
    select: {
      id: true,
      status: true,
      total: true,
      history: {
        where: { status: 'CANCELLED' },
        select: { createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 1,
      },
    },
  },
} satisfies Prisma.PaymentIntentInclude;

/** Tài khoản nhận tiền VietQR (cấu hình của sàn, không lưu theo giao dịch). */
export interface VietqrReceiver {
  bankBin: string;
  accountNo: string;
  accountName: string;
  template?: string;
}

type PaymentRow = {
  id: number;
  method: string;
  status: PaymentIntentStatus;
  amount: number;
  expiresAt: Date;
  checkoutUrl: string | null;
  transferContent: string | null;
  checkout: Prisma.JsonValue;
  orders?: Array<{ id: number }> | null;
};

export function toPaymentResponse(
  payment: PaymentRow,
  receiver?: VietqrReceiver | null,
) {
  const vietqr =
    payment.method === 'VIETQR' && payment.transferContent && receiver
      ? receiver
      : null;
  return {
    id: payment.id,
    status: payment.status,
    amount: payment.amount,
    expiresAt: payment.expiresAt,
    checkoutUrl: payment.checkoutUrl,
    // QR VietQR dựng lại từ cấu hình sàn + số tiền + nội dung chuyển khoản
    qrDataUrl: vietqr
      ? vietQrImageUrl({
          ...vietqr,
          amount: payment.amount,
          content: payment.transferContent!,
        })
      : null,
    transferContent: payment.transferContent ?? null,
    receivingAccountNo: vietqr?.accountNo ?? null,
    receivingAccountName: vietqr?.accountName ?? null,
    receivingBankBin: vietqr?.bankBin ?? null,
    orderId: payment.orders?.[0]?.id ?? null,
    orderIds: payment.orders?.map((o) => o.id) ?? [],
    items: checkoutItems(payment.checkout),
  };
}

type RefundOrder = {
  id: number;
  status: string;
  total: number;
  history: Array<{ createdAt: Date }>;
};

/** Đơn đã hủy sau lần hoàn tiền gần nhất (`refundedAt`) = đơn còn chờ hoàn. */
export function pendingRefundOrders(
  orders: RefundOrder[],
  refundedAt: Date | null,
) {
  return orders.filter(
    (o) =>
      o.status === 'CANCELLED' &&
      (!refundedAt || (o.history[0]?.createdAt ?? new Date(0)) > refundedAt),
  );
}

/** Số tiền admin cần hoàn lúc này và số đã hoàn của một giao dịch. */
export function refundSummary(row: {
  status: PaymentIntentStatus;
  amount: number;
  refundedAt: Date | null;
  orders: RefundOrder[];
}) {
  const pending = pendingRefundOrders(row.orders, row.refundedAt);
  const cancelled = row.orders.filter((o) => o.status === 'CANCELLED');
  const sum = (list: RefundOrder[]) => list.reduce((s, o) => s + o.total, 0);
  const done = cancelled.filter((o) => !pending.includes(o));
  return {
    // Không có đơn nào (thanh toán đến sau khi giữ hàng hết hạn): hoàn cả giao dịch.
    refundAmount:
      row.status === 'REFUND_REQUIRED'
        ? row.orders.length
          ? sum(pending)
          : row.amount
        : 0,
    refundedAmount:
      row.status === 'REFUNDED' && !row.orders.length ? row.amount : sum(done),
    refundOrderIds:
      row.status === 'REFUND_REQUIRED' ? pending.map((o) => o.id) : [],
  };
}
