/**
 * Hoàn tiền VNPAY theo từng đơn con. Một giao dịch VNPAY có thể tạo nhiều đơn (mỗi shop một đơn):
 * hủy/trả một đơn chỉ được hoàn đúng phần của đơn đó, không phải cả giao dịch. Hàm thuần để unit test.
 */

/** Số tiền còn phải hoàn cho một đơn: tổng đơn trừ phần đã ghi hoàn trước đó (vd. trả hàng một phần). */
export function orderRefundAmount(
  orderTotal: number,
  alreadyRecorded: number,
): number {
  const total = Math.max(0, Math.round(orderTotal));
  return Math.max(0, total - Math.max(0, Math.round(alreadyRecorded)));
}

export type IntentRefundState = 'PAID' | 'REFUND_REQUIRED' | 'REFUNDED';

/**
 * Trạng thái giao dịch sau khi sàn chuyển xong các khoản đang chờ.
 * - Còn khoản chờ hoàn → REFUND_REQUIRED (vẫn nằm trong hàng đợi của admin).
 * - Mọi đơn của giao dịch đều đã hoàn trọn → REFUNDED.
 * - Chỉ hoàn một phần (các đơn shop khác vẫn chạy) → PAID; số đã hoàn xem ở `refundedAmount`.
 */
export function intentStateAfterRefunds(input: {
  orderIds: number[];
  /** orderId của các khoản hoàn cấp đơn đã chuyển xong */
  fullyRefundedOrderIds: number[];
  pendingCount: number;
}): IntentRefundState {
  if (input.pendingCount > 0) return 'REFUND_REQUIRED';
  if (input.orderIds.length === 0) return 'REFUNDED';
  const done = new Set(input.fullyRefundedOrderIds);
  return input.orderIds.every((id) => done.has(id)) ? 'REFUNDED' : 'PAID';
}
