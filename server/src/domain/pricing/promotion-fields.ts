import type { Prisma } from '../../../generated/prisma/client.js';

export type ComboKind = 'BUY_X_GET_Y' | 'MULTI_BUY' | 'BUNDLE_PRICE';

/** Cấu hình combo lưu trong Promotion.combo (Json). */
export interface ComboRule {
  type: ComboKind;
  /** BUY_X_GET_Y: X; MULTI_BUY: số món tối thiểu; BUNDLE_PRICE: số món mỗi gói */
  buyQty: number;
  /** BUY_X_GET_Y: Y món rẻ nhất được tặng */
  getQty: number | null;
  /** MULTI_BUY: % giảm thêm */
  percent: number | null;
  /** BUNDLE_PRICE: giá cả gói (đồng) */
  price: number | null;
}

export function comboOf(
  json: Prisma.JsonValue | null | undefined,
): ComboRule | null {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return null;
  const o = json as Record<string, unknown>;
  if (
    o.type !== 'BUY_X_GET_Y' &&
    o.type !== 'MULTI_BUY' &&
    o.type !== 'BUNDLE_PRICE'
  )
    return null;
  const num = (v: unknown) => (typeof v === 'number' ? v : null);
  return {
    type: o.type,
    buyQty: num(o.buyQty) ?? 0,
    getQty: num(o.getQty),
    percent: num(o.percent),
    price: num(o.price),
  };
}

export function toComboJson(
  rule: ComboRule | null,
): Prisma.InputJsonValue | undefined {
  return rule ? (rule as unknown as Prisma.InputJsonValue) : undefined;
}

type DiscountFields = {
  type: string;
  discountType: string;
  discountValue: number;
};

/** % giảm: DISCOUNT / FLASH_SALE (theo %) và voucher PERCENT. */
export function percentOf(p: DiscountFields): number {
  if (p.type === 'VOUCHER')
    return p.discountType === 'PERCENT' ? p.discountValue : 0;
  return p.type === 'DISCOUNT' || p.type === 'FLASH_SALE' ? p.discountValue : 0;
}

/** Số tiền giảm cố định: chỉ voucher AMOUNT. */
export function amountOf(p: DiscountFields): number | null {
  return p.type === 'VOUCHER' && p.discountType === 'AMOUNT'
    ? p.discountValue
    : null;
}

/** Dạng trường "rời" như API cũ (đọc từ discountValue / combo). */
export function legacyPromotionFields(
  p: DiscountFields & { combo: Prisma.JsonValue | null },
) {
  const rule = comboOf(p.combo);
  return {
    discountPercent: percentOf(p),
    discountAmount: amountOf(p),
    comboType: rule?.type ?? null,
    comboBuyQty: rule?.buyQty ?? null,
    comboGetQty: rule?.getQty ?? null,
    comboPercent: rule?.percent ?? null,
    comboPrice: rule?.price ?? null,
  };
}

/** Trường rời từ form → cột lưu: `discountValue` (Int) và `combo` (Json). */
export function promotionColumns(input: {
  type: string;
  discountType?: string | null;
  discountPercent?: number | null;
  discountAmount?: number | null;
  comboType?: ComboKind | null;
  comboBuyQty?: number | null;
  comboGetQty?: number | null;
  comboPercent?: number | null;
  comboPrice?: number | null;
}) {
  const discountValue =
    input.type === 'VOUCHER' && input.discountType === 'AMOUNT'
      ? (input.discountAmount ?? 0)
      : Math.round(input.discountPercent ?? 0);
  const combo: ComboRule | null =
    input.type === 'COMBO' && input.comboType
      ? {
          type: input.comboType,
          buyQty: input.comboBuyQty ?? 0,
          getQty: input.comboGetQty ?? null,
          percent:
            input.comboPercent != null ? Math.round(input.comboPercent) : null,
          price: input.comboPrice ?? null,
        }
      : null;
  return { discountValue, combo };
}
