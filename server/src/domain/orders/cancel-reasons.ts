/**
 * Lý do người mua hủy đơn (checklist). Lưu nhãn vào lịch sử đơn và gửi cho shop,
 * giúp shop biết vì sao mất đơn (đổi ý, giá, xác nhận chậm…). Frontend dùng cùng danh sách mã.
 */
export const BUYER_CANCEL_REASONS = {
  CHANGE_ADDRESS: 'Muốn thay đổi địa chỉ / thông tin nhận hàng',
  CHANGE_ITEMS: 'Muốn thay đổi sản phẩm (phân loại, số lượng…)',
  CHANGE_PAYMENT: 'Muốn đổi phương thức thanh toán',
  ADD_VOUCHER: 'Muốn áp hoặc đổi mã giảm giá',
  DUPLICATE_ORDER: 'Đặt trùng đơn',
  FOUND_CHEAPER: 'Tìm thấy nơi khác giá tốt hơn',
  SLOW_SHOP: 'Shop xác nhận / chuẩn bị hàng quá lâu',
  NO_LONGER_NEEDED: 'Không còn nhu cầu mua',
  OTHER: 'Lý do khác',
} as const;

export type BuyerCancelReason = keyof typeof BUYER_CANCEL_REASONS;
export const BUYER_CANCEL_REASON_CODES = Object.keys(BUYER_CANCEL_REASONS) as [
  BuyerCancelReason,
  ...BuyerCancelReason[],
];

export function buyerCancelText(
  code: BuyerCancelReason,
  note?: string | null,
): string {
  const label = BUYER_CANCEL_REASONS[code] ?? 'Lý do khác';
  const n = note?.trim();
  return n ? `${label} — ${n}` : label;
}
