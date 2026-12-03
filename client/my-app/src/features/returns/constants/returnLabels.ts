import { tr } from '@/lib/i18n';
/** Khớp server (returns.core.ts): shop có ngần này giờ để phản hồi yêu cầu trả hàng. */
export const SHOP_RESPONSE_HOURS = 48;

/** Shop đã quá hạn phản hồi → người mua được khiếu nại lên sàn. */
export function isShopOverdue(createdAt: string, now = Date.now()) {
  return now - new Date(createdAt).getTime() > SHOP_RESPONSE_HOURS * 3_600_000;
}

export const RETURN_STATUS: Record<string, { text: string; cls: string }> = {
  REQUESTED: { text: tr('returns.cho_shop_xu_ly'), cls: 'bg-gold-soft text-gold-strong' },
  APPROVED: { text: tr('returns.da_duyet_cho_gui_hang'), cls: 'bg-paper-emit text-ink' },
  REJECTED: { text: tr('returns.shop_tu_choi'), cls: 'bg-accent-soft text-accent' },
  SHIPPING_BACK: { text: tr('returns.dang_gui_ve_shop'), cls: 'bg-paper-emit text-ink' },
  RECEIVED: { text: tr('returns.shop_da_nhan'), cls: 'bg-paper-emit text-ink' },
  REFUNDED: { text: tr('returns.da_xu_ly_tra_hang'), cls: 'bg-success/10 text-success' },
  DISPUTED: { text: tr('returns.dang_khieu_nai'), cls: 'bg-gold-soft text-gold-strong' },
  CANCELLED: { text: tr('returns.da_huy'), cls: 'bg-paper-emit text-ink-soft' },
};

/** Không có hàng để gửi trả: đồng ý là hoàn tiền luôn (khớp server returns.core.ts). */
export const isNoGoodsReason = (reason: string) => reason === 'NOT_RECEIVED';

export const RETURN_REASON: Record<string, string> = {
  DAMAGED: tr('returns.hang_hong_vo'),
  WRONG_ITEM: tr('returns.giao_sai_san_pham'),
  NOT_AS_DESCRIBED: tr('returns.khong_dung_mo_ta'),
  MISSING_PART: tr('returns.thieu_phu_kien_chi_tiet'),
  CHANGED_MIND: tr('returns.doi_y_con_nguyen_tem'),
  NOT_RECEIVED: tr('returns.chua_nhan_duoc_hang'),
  OTHER: tr('returns.khac'),
};
