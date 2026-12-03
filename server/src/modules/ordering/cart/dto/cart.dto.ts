import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const addCartItemSchema = z
  .object({
    skuId: z.number().int().positive(),
    quantity: z.number().int().min(1),
    /** GĐ7.6: thêm từ bài đăng của shop (ref=post:<id>) để đo đơn đến từ bài đăng */
    refPostId: z.number().int().positive().optional(),
  })
  .strict();

const updateCartItemSchema = z
  .object({
    quantity: z.number().int().min(1),
  })
  .strict();

const cartItemResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  skuId: z.number(),
  quantity: z.number(),
  lockedPaymentIntentId: z.number().nullable(),
  promotionPercent: z.number().nullable(),
  sku: z.object({
    id: z.number(),
    productId: z.number(),
    value: z.string(),
    price: z.number(),
    stock: z.number(),
    image: z.string().nullable(),
    optionIds: z.array(z.number()),
    product: z.object({
      id: z.number(),
      sellerId: z.number(),
      name: z.string(),
      isPublic: z.boolean(),
      variants: z.any(),
      seller: z.object({
        id: z.number(),
        name: z.string(),
        shop: z.object({ name: z.string() }).nullable(),
      }),
      brand: z
        .object({
          id: z.number(),
          name: z.string(),
          logo: z.string().nullable(),
        })
        .nullable(),
    }),
  }),
});

const cartGroupResponseSchema = z.object({
  shopId: z.number(),
  shopName: z.string(),
  items: z.array(cartItemResponseSchema),
});

export class AddCartItemDto extends createZodDto(addCartItemSchema) {}
export class UpdateCartItemDto extends createZodDto(updateCartItemSchema) {}
export class CartGroupResponseDto extends createZodDto(
  cartGroupResponseSchema,
) {}

// ---- GĐ2: báo giá giỏ hàng

const cartQuoteSchema = z
  .object({
    /** Bỏ trống = toàn bộ giỏ. */
    cartItemIds: z
      .array(z.number().int().positive())
      .min(1)
      .max(200)
      .optional(),
    voucherCodes: z
      .array(
        z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9]{4,20}$/),
      )
      .max(20)
      .optional(),
    /** GĐ3: tỉnh/thành nhận hàng để tính phí ship; bỏ trống thì phí ship = 0 và `shipping.missingProvince`. */
    shippingProvinceCode: z.string().trim().min(2).max(40).optional(),
  })
  .strict();

const appliedPromotionSchema = z.object({
  promotionId: z.number(),
  code: z.string().optional(),
  name: z.string().optional(),
  discount: z.number(),
});

const quoteLineSchema = z.object({
  key: z.number(),
  skuId: z.number(),
  productId: z.number(),
  shopId: z.number(),
  quantity: z.number(),
  basePrice: z.number(),
  unitPrice: z.number(),
  priceSource: z.enum(['NONE', 'DISCOUNT', 'FLASH_SALE']),
  productPromotionId: z.number().nullable(),
  flashSaleItemId: z.number().nullable(),
  flashPromotionId: z.number().nullable(),
  flashNotice: z
    .object({ available: z.number(), salePrice: z.number() })
    .nullable(),
  productDiscount: z.number(),
  comboPromotionId: z.number().nullable(),
  comboDiscount: z.number(),
  voucherDiscount: z.number(),
  lineTotal: z.number(),
  finalUnitPrice: z.number(),
});

const quoteShopSchema = z.object({
  shopId: z.number(),
  itemsSubtotal: z.number(),
  productDiscount: z.number(),
  comboDiscount: z.number(),
  voucherDiscount: z.number(),
  shippingFee: z.number(),
  shippingDiscount: z.number(),
  total: z.number(),
  voucher: appliedPromotionSchema.nullable(),
  freeship: appliedPromotionSchema.nullable(),
  combos: z.array(appliedPromotionSchema),
});

const voucherOfferSchema = z.object({
  promotionId: z.number(),
  code: z.string(),
  name: z.string(),
  shopId: z.number(),
  kind: z.enum(['PERCENT', 'AMOUNT', 'FREESHIP']),
  percent: z.number().nullable(),
  amount: z.number().nullable(),
  maxDiscount: z.number().nullable(),
  minOrderValue: z.number(),
  endAt: z.string().nullable(),
  eligible: z.boolean(),
  reason: z.string().nullable(),
});

const cartQuoteResponseSchema = z.object({
  lines: z.array(quoteLineSchema),
  shops: z.array(quoteShopSchema),
  totals: z.object({
    itemsSubtotal: z.number(),
    productDiscount: z.number(),
    comboDiscount: z.number(),
    voucherDiscount: z.number(),
    shippingFee: z.number(),
    shippingDiscount: z.number(),
    total: z.number(),
  }),
  voucherErrors: z.array(z.object({ code: z.string(), reason: z.string() })),
  /** Voucher đang mở của các shop trong giỏ, để người mua chọn. */
  offers: z.array(voucherOfferSchema),
  /** GĐ3: phí ship theo shop (vùng + cân nặng). */
  shipping: z.object({
    missingProvince: z.boolean(),
    shops: z.array(
      z.object({
        shopId: z.number(),
        fromProvinceCode: z.string().nullable(),
        toProvinceCode: z.string(),
        zone: z.enum([
          'SAME_PROVINCE',
          'SAME_REGION',
          'NEAR_REGION',
          'CROSS_REGION',
        ]),
        weightGram: z.number(),
        fee: z.number(),
      }),
    ),
  }),
});

export class CartQuoteDto extends createZodDto(cartQuoteSchema) {}
export class CartQuoteResponseDto extends createZodDto(
  cartQuoteResponseSchema,
) {}
