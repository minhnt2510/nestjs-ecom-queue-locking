import type { PricedShop } from './pricing.core.js';

/**
 * Tiền của một đơn (một shop) từ báo giá: các khoản giảm sản phẩm / combo / voucher gộp làm `discount`,
 * giảm phí ship (freeship) trừ thẳng vào `shippingFee`. Luôn có `total = subtotal - discount + shippingFee`.
 */
export function orderMoney(shop?: PricedShop | null) {
  if (!shop) return { subtotal: 0, discount: 0, shippingFee: 0, total: 0 };
  return {
    subtotal: shop.itemsSubtotal,
    discount: shop.productDiscount + shop.comboDiscount + shop.voucherDiscount,
    shippingFee: shop.shippingFee - shop.shippingDiscount,
    total: shop.total,
  };
}
