import type { Quote } from './pricing.core.js';

/**
 * GĐ7.8: các khuyến mãi đã áp vào đơn của một shop (giảm giá sản phẩm, flash sale, combo, voucher, freeship),
 * lưu vào `Order.promotionIds` để báo cáo hiệu quả từng chương trình.
 */
export function appliedPromotionIds(quote: Pick<Quote, 'lines' | 'shops'>, shopId: number): number[] {
  const ids = new Set<number>();
  for (const l of quote.lines) {
    if (l.shopId !== shopId) continue;
    for (const id of [l.productPromotionId, l.flashPromotionId, l.comboPromotionId]) if (id) ids.add(id);
  }
  const shop = quote.shops.find((s) => s.shopId === shopId);
  if (shop) {
    for (const p of [shop.voucher, shop.freeship, ...shop.combos]) if (p?.promotionId) ids.add(p.promotionId);
  }
  return [...ids].sort((a, b) => a - b);
}

/** GĐ7.6: bài đăng dẫn tới đơn = ref của dòng giỏ được thêm gần nhất có ref. */
export function refPostOf(items: Array<{ refPostId?: number | null; updatedAt?: Date }>): number | null {
  const withRef = items.filter((i) => i.refPostId);
  if (!withRef.length) return null;
  withRef.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
  return withRef[0].refPostId ?? null;
}

/** Curator: tủ hàng curator dẫn tới đơn = ref curator của dòng giỏ được thêm gần nhất có ref. */
export function refCuratorOf(items: Array<{ refCuratorId?: number | null; updatedAt?: Date }>): number | null {
  const withRef = items.filter((i) => i.refCuratorId);
  if (!withRef.length) return null;
  withRef.sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0));
  return withRef[0].refCuratorId ?? null;
}

/** Ghi kèm báo giá VNPAY để lúc IPN tạo đơn vẫn có thông tin quy kết. */
export type AttributionByShop = Record<string, { promotionIds: number[]; refPostId: number | null; refCuratorId?: number | null }>;

export function attributionByShop(
  quote: Pick<Quote, 'lines' | 'shops'>,
  items: Array<{ shopId: number; refPostId?: number | null; refCuratorId?: number | null; updatedAt?: Date }>,
): AttributionByShop {
  const out: AttributionByShop = {};
  for (const shopId of new Set(items.map((i) => i.shopId))) {
    const shopItems = items.filter((i) => i.shopId === shopId);
    out[String(shopId)] = { promotionIds: appliedPromotionIds(quote, shopId), refPostId: refPostOf(shopItems), refCuratorId: refCuratorOf(shopItems) };
  }
  return out;
}
