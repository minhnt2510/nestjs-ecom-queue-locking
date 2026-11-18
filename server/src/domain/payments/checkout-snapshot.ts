import type { Prisma } from '../../../generated/prisma/client.js';

/** Một dòng hàng đang giữ cho thanh toán online (trước là bảng PaymentIntentItem). */
export interface CheckoutItem {
  skuId: number;
  productName: string;
  skuValue: string;
  image: string | null;
  /** Đơn giá thực trả (đồng) */
  price: number;
  /** Thành tiền thực trả sau mọi giảm giá (đồng) */
  lineTotal: number;
  /** Tổng giảm so với giá gốc SKU (đồng) */
  discountAmount: number;
  quantity: number;
}

/** Địa chỉ giao hàng chụp lúc giữ hàng. */
export interface CheckoutShipping {
  name: string | null;
  phone: string | null;
  address: string | null;
  provinceCode?: string | null;
}

/**
 * PaymentIntent.checkout: ảnh chụp lúc giữ hàng để tạo đơn sau khi thanh toán thành công.
 * `quote` là báo giá theo shop (trước là cột PaymentIntent.pricing).
 */
export interface CheckoutSnapshot {
  items: CheckoutItem[];
  quote: Prisma.JsonValue | null;
  shipping: CheckoutShipping;
  voucherCodes: string[];
  voucherPromotionId: number | null;
}

function obj(
  json: Prisma.JsonValue | null | undefined,
): Record<string, unknown> {
  return json && typeof json === 'object' && !Array.isArray(json) ? json : {};
}

export function checkoutOf(
  json: Prisma.JsonValue | null | undefined,
): CheckoutSnapshot {
  const o = obj(json);
  const shipping = obj(o.shipping as Prisma.JsonValue);
  return {
    items: Array.isArray(o.items) ? (o.items as CheckoutItem[]) : [],
    quote: (o.quote as Prisma.JsonValue) ?? null,
    shipping: {
      name: (shipping.name as string) ?? null,
      phone: (shipping.phone as string) ?? null,
      address: (shipping.address as string) ?? null,
      provinceCode: (shipping.provinceCode as string) ?? null,
    },
    voucherCodes: Array.isArray(o.voucherCodes)
      ? (o.voucherCodes as string[])
      : [],
    voucherPromotionId: (o.voucherPromotionId as number) ?? null,
  };
}

export function checkoutItems(
  json: Prisma.JsonValue | null | undefined,
): CheckoutItem[] {
  return checkoutOf(json).items;
}

export function toCheckoutJson(c: CheckoutSnapshot): Prisma.InputJsonValue {
  return c as unknown as Prisma.InputJsonValue;
}
