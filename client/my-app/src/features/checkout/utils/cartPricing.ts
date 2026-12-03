import {
  type CartControllerQuote200,
  type CartControllerQuote200OffersItem
} from '@/api/hooks';
import { type CartItemView } from '@/features/checkout/hooks/useCart';
import { getProductFallbackImage } from '@/components/common/ProductImage';
import { formatVND } from '@/utils/format';
import { tr } from '@/lib/i18n';

/** Trích xuất ảnh đầu tiên của SKU trong giỏ hàng, fallback thông minh theo tên sản phẩm. */
export /** Trích xuất ảnh đầu tiên của SKU trong giỏ hàng, fallback thông minh theo tên sản phẩm. */
function getCartItemImage(item: CartItemView): string | undefined {
  const raw = item.sku.image?.trim();
  if (raw) return raw;
  const productName = item.sku.product.name;
  return getProductFallbackImage(productName ?? item.sku.value);
}

/** Giá sau khuyến mãi của một item khi chưa có báo giá server (giỏ hàng tạm của khách chưa đăng nhập). */
export /** Giá sau khuyến mãi của một item khi chưa có báo giá server (giỏ hàng tạm của khách chưa đăng nhập). */
function unitPrice(item: CartItemView): number {
  const percent = item.promotionPercent ?? 0;
  if (percent <= 0) return item.sku.price;
  return Math.round(item.sku.price * (1 - percent / 100));
}

export type Quote = CartControllerQuote200;

export type Offer = CartControllerQuote200OffersItem;

export function offerText(o: Offer): string {
  const min = o.minOrderValue > 0 ? tr('checkout.don_tu', { v: formatVND(o.minOrderValue) }) : '';
  if (o.kind === 'AMOUNT') return tr('checkout.giam', { v: formatVND(o.amount ?? 0), min: min });
  if (o.kind === 'FREESHIP') return `Freeship${o.maxDiscount ? tr('checkout.toi_da', { v: formatVND(o.maxDiscount) }) : ''}${min}`;
  return tr('checkout.giam_2', { percent: o.percent, v: o.maxDiscount ? tr('checkout.toi_da', { v: formatVND(o.maxDiscount) }) : '', min: min });
}
