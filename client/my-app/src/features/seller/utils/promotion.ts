import {
  type PromotionControllerCreateBody,
  type PromotionControllerFindAll200Item
} from '@/api/hooks';
import { formatVND } from '@/utils/format';

export type Promotion = PromotionControllerFindAll200Item;

export type PromoType = PromotionControllerCreateBody['type'];

export type DiscountKind = NonNullable<PromotionControllerCreateBody['discountType']>;

export type ComboKind = NonNullable<PromotionControllerCreateBody['comboType']>;

export type FlashRow = { skuId: number; salePrice: string; quota: string; perUserLimit: string; sold: number };

export type FormState = {
  id?: number;
  name: string;
  type: PromoType;
  discountPercent: string;
  code: string;
  startAt: string;
  endAt: string;
  maxUses: string;
  productIds: number[];
  discountType: DiscountKind;
  discountAmount: string;
  maxDiscount: string;
  minOrderValue: string;
  perUserLimit: string;
  voucherScope: 'SHOP' | 'PRODUCTS';
  comboType: ComboKind;
  comboBuyQty: string;
  comboGetQty: string;
  comboPercent: string;
  comboPrice: string;
  flashItems: FlashRow[];
};

export const emptyForm: FormState = {
  name: '',
  type: 'VOUCHER',
  discountPercent: '',
  code: '',
  startAt: '',
  endAt: '',
  maxUses: '',
  productIds: [],
  discountType: 'PERCENT',
  discountAmount: '',
  maxDiscount: '',
  minOrderValue: '',
  perUserLimit: '',
  voucherScope: 'SHOP',
  comboType: 'MULTI_BUY',
  comboBuyQty: '2',
  comboGetQty: '1',
  comboPercent: '',
  comboPrice: '',
  flashItems: [],
};

export const TYPE_LABELS: Record<Promotion['type'], string> = {
  VOUCHER: 'Voucher',
  DISCOUNT: 'Giảm giá',
  FLASH_SALE: 'Flash Sale',
  COMBO: 'Combo',
};

export const TYPE_BADGE: Record<Promotion['type'], string> = {
  VOUCHER: 'bg-accent-soft text-accent',
  DISCOUNT: 'bg-gold/10 text-gold',
  FLASH_SALE: 'bg-error/10 text-error',
  COMBO: 'bg-success/10 text-success',
};

export const COMBO_LABELS: Record<ComboKind, string> = {
  BUY_X_GET_Y: 'Mua X tặng Y',
  MULTI_BUY: 'Mua nhiều giảm thêm %',
  BUNDLE_PRICE: 'Gói giá cố định',
};

export const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

export function promotionStatus(p: Promotion): { label: string; className: string } {
  if (!p.isActive) return { label: 'Đã tắt', className: 'bg-paper-emit text-ink-soft' };
  const now = Date.now();
  const start = p.startAt ? new Date(p.startAt).getTime() : null;
  const end = p.endAt ? new Date(p.endAt).getTime() : null;
  if (start && start > now) return { label: 'Sắp diễn ra', className: 'bg-gold/10 text-gold' };
  if (end && end < now) return { label: 'Đã kết thúc', className: 'bg-paper-emit text-ink-soft' };
  return { label: 'Đang chạy', className: 'bg-success/10 text-success' };
}

export function toDateTimeLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Mô tả ngắn mức giảm cho bảng danh sách. */
export /** Mô tả ngắn mức giảm cho bảng danh sách. */
function benefitText(p: Promotion): string {
  switch (p.type) {
    case 'VOUCHER':
      if (p.discountType === 'AMOUNT') return `-${formatVND(p.discountAmount ?? 0)}`;
      if (p.discountType === 'FREESHIP') return p.maxDiscount ? `Freeship tối đa ${formatVND(p.maxDiscount)}` : 'Freeship';
      return `-${p.discountPercent}%${p.maxDiscount ? ` (tối đa ${formatVND(p.maxDiscount)})` : ''}`;
    case 'DISCOUNT':
      return `-${p.discountPercent}%`;
    case 'FLASH_SALE':
      return p.flashItems?.length ? `${p.flashItems.length} SKU giá sale` : `-${p.discountPercent}%`;
    case 'COMBO':
      if (p.comboType === 'BUY_X_GET_Y') return `Mua ${p.comboBuyQty} tặng ${p.comboGetQty}`;
      if (p.comboType === 'MULTI_BUY') return `Từ ${p.comboBuyQty} món -${p.comboPercent}%`;
      if (p.comboType === 'BUNDLE_PRICE') return `${p.comboBuyQty} món ${formatVND(p.comboPrice ?? 0)}`;
      return 'Combo';
  }
}

export function conditionText(p: Promotion): string {
  const parts: string[] = [];
  if (p.type === 'VOUCHER') {
    if (p.minOrderValue > 0) parts.push(`Đơn từ ${formatVND(p.minOrderValue)}`);
    if (p.perUserLimit) parts.push(`${p.perUserLimit} lượt/người`);
    if (p.products?.length) parts.push(`${p.products.length} sản phẩm`);
  } else if (p.type === 'FLASH_SALE' && p.flashItems?.length) {
    const sold = p.flashItems.reduce((a, f) => a + f.sold, 0);
    const quota = p.flashItems.reduce((a, f) => a + f.quota, 0);
    parts.push(`Đã bán ${sold}/${quota} suất`);
  } else if (p.products?.length) {
    parts.push(`${p.products.length} sản phẩm`);
  }
  return parts.join(' · ') || '—';
}
