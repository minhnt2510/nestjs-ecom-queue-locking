/** Khớp server (returns.core.ts): shop có ngần này giờ để phản hồi yêu cầu trả hàng. */
export const SHOP_RESPONSE_HOURS = 48;

/** Shop đã quá hạn phản hồi → người mua được khiếu nại lên sàn. */
export function isShopOverdue(createdAt: string, now = Date.now()) {
  return now - new Date(createdAt).getTime() > SHOP_RESPONSE_HOURS * 3_600_000;
}

export const RETURN_STATUS: Record<string, { text: string; cls: string }> = {
  REQUESTED: { text: 'Chờ shop xử lý', cls: 'bg-yellow-50 text-yellow-700' },
  APPROVED: { text: 'Đã duyệt · chờ gửi hàng', cls: 'bg-blue-50 text-blue-700' },
  REJECTED: { text: 'Shop từ chối', cls: 'bg-red-50 text-red-700' },
  SHIPPING_BACK: { text: 'Đang gửi về shop', cls: 'bg-blue-50 text-blue-700' },
  RECEIVED: { text: 'Shop đã nhận', cls: 'bg-blue-50 text-blue-700' },
  REFUNDED: { text: 'Đã xử lý trả hàng', cls: 'bg-green-50 text-green-700' },
  DISPUTED: { text: 'Đang khiếu nại', cls: 'bg-orange-50 text-orange-700' },
  CANCELLED: { text: 'Đã hủy', cls: 'bg-paper-emit text-ink-soft' },
};

/** Không có hàng để gửi trả: đồng ý là hoàn tiền luôn (khớp server returns.core.ts). */
export const isNoGoodsReason = (reason: string) => reason === 'NOT_RECEIVED';

export const RETURN_REASON: Record<string, string> = {
  DAMAGED: 'Hàng hỏng, vỡ',
  WRONG_ITEM: 'Giao sai sản phẩm',
  NOT_AS_DESCRIBED: 'Không đúng mô tả',
  MISSING_PART: 'Thiếu phụ kiện, chi tiết',
  CHANGED_MIND: 'Đổi ý (còn nguyên tem)',
  NOT_RECEIVED: 'Chưa nhận được hàng',
  OTHER: 'Khác',
};
