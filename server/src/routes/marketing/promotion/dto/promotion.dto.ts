import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const PROMOTION_TYPES = ['VOUCHER', 'DISCOUNT', 'FLASH_SALE', 'COMBO'] as const;
const DISCOUNT_TYPES = ['PERCENT', 'AMOUNT', 'FREESHIP'] as const;
const AUDIENCES = ['ALL', 'FOLLOWERS', 'NEW_BUYERS', 'RETURNING'] as const;
const COMBO_TYPES = ['BUY_X_GET_Y', 'MULTI_BUY', 'BUNDLE_PRICE'] as const;

const money = z.number().int().min(0).max(1_000_000_000);

/** Một SKU trong flash sale (GĐ2.6). */
const flashItemInputSchema = z
  .object({
    skuId: z.number().int().positive(),
    salePrice: z.number().int().min(1).max(1_000_000_000),
    quota: z.number().int().min(1).max(1_000_000),
    /** Mặc định 3 suất mỗi người (chốt 13/10). */
    perUserLimit: z.number().int().min(1).max(100).optional(),
  })
  .strict();

const promotionFields = {
  name: z.string().trim().min(1).max(100),
  discountPercent: z.number().min(0).max(90).optional(),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{4,20}$/)
    .optional(),
  startAt: z.coerce.date().nullish(),
  endAt: z.coerce.date().nullish(),
  maxUses: z.number().int().min(1).nullish(),
  productIds: z.array(z.number().int().positive()).max(500).optional(),
  // GĐ2 — voucher
  discountType: z.enum(DISCOUNT_TYPES).optional(),
  discountAmount: money.nullish(),
  maxDiscount: money.nullish(),
  minOrderValue: money.optional(),
  perUserLimit: z.number().int().min(1).max(1000).nullish(),
  audience: z.enum(AUDIENCES).optional(),
  // GĐ2 — combo
  comboType: z.enum(COMBO_TYPES).nullish(),
  comboBuyQty: z.number().int().min(1).max(100).nullish(),
  comboGetQty: z.number().int().min(1).max(100).nullish(),
  comboPercent: z.number().min(1).max(90).nullish(),
  comboPrice: money.nullish(),
  // GĐ2 — flash sale theo SKU
  flashItems: z.array(flashItemInputSchema).max(200).optional(),
};

/** Dữ liệu đã gộp (tạo mới, hoặc bản hiện có + thay đổi) để kiểm theo loại. */
export interface PromotionShape {
  type: (typeof PROMOTION_TYPES)[number];
  discountPercent?: number | null;
  code?: string | null;
  startAt?: Date | null;
  endAt?: Date | null;
  productIds?: number[];
  discountType?: (typeof DISCOUNT_TYPES)[number] | null;
  discountAmount?: number | null;
  comboType?: (typeof COMBO_TYPES)[number] | null;
  comboBuyQty?: number | null;
  comboGetQty?: number | null;
  comboPercent?: number | null;
  comboPrice?: number | null;
  flashItems?: Array<{ skuId: number }>;
}

/** Kiểm ràng buộc theo loại khuyến mãi; trả danh sách lỗi [đường dẫn, thông báo]. */
export function promotionIssues(d: PromotionShape): Array<[string, string]> {
  const issues: Array<[string, string]> = [];
  const pct = d.discountPercent ?? 0;
  if (d.startAt && d.endAt && d.startAt >= d.endAt)
    issues.push(['endAt', 'Thời gian kết thúc phải sau thời gian bắt đầu']);
  if (d.type !== 'VOUCHER' && d.code)
    issues.push(['code', 'Chỉ VOUCHER mới có mã giảm giá']);
  switch (d.type) {
    case 'VOUCHER': {
      if (!d.code) issues.push(['code', 'Mã giảm giá bắt buộc cho VOUCHER']);
      const kind = d.discountType ?? 'PERCENT';
      if (kind === 'PERCENT' && (pct < 1 || pct > 90))
        issues.push(['discountPercent', 'Voucher giảm % cần từ 1 đến 90']);
      if (kind === 'AMOUNT' && !(d.discountAmount && d.discountAmount > 0))
        issues.push(['discountAmount', 'Voucher giảm tiền cần số tiền giảm']);
      break;
    }
    case 'DISCOUNT':
      if (pct < 1 || pct > 90)
        issues.push(['discountPercent', 'Giảm giá cần từ 1 đến 90%']);
      if (!d.productIds?.length)
        issues.push(['productIds', 'Cần chọn ít nhất một sản phẩm']);
      break;
    case 'FLASH_SALE':
      if (!d.startAt || !d.endAt)
        issues.push([
          'startAt',
          'Flash Sale bắt buộc có thời gian bắt đầu và kết thúc',
        ]);
      if (!d.flashItems?.length && !(pct >= 1 && d.productIds?.length)) {
        issues.push([
          'flashItems',
          'Flash Sale cần ít nhất một SKU với giá sale và số suất',
        ]);
      }
      if (
        d.flashItems &&
        new Set(d.flashItems.map((f) => f.skuId)).size !== d.flashItems.length
      ) {
        issues.push([
          'flashItems',
          'Mỗi SKU chỉ xuất hiện một lần trong flash sale',
        ]);
      }
      break;
    case 'COMBO':
      if (!d.productIds?.length)
        issues.push(['productIds', 'Combo cần chọn sản phẩm áp dụng']);
      if (!d.comboType) issues.push(['comboType', 'Chọn kiểu combo']);
      if (d.comboType === 'BUY_X_GET_Y' && !(d.comboBuyQty && d.comboGetQty))
        issues.push(['comboBuyQty', 'Mua X tặng Y cần X và Y']);
      if (
        d.comboType === 'MULTI_BUY' &&
        !((d.comboBuyQty ?? 0) >= 2 && d.comboPercent)
      )
        issues.push([
          'comboPercent',
          'Mua nhiều giảm thêm cần số món tối thiểu (≥ 2) và % giảm',
        ]);
      if (
        d.comboType === 'BUNDLE_PRICE' &&
        !((d.comboBuyQty ?? 0) >= 2 && d.comboPrice)
      )
        issues.push([
          'comboPrice',
          'Gói giá cố định cần số món mỗi gói (≥ 2) và giá gói',
        ]);
      break;
  }
  return issues;
}

const createPromotionSchema = z
  .object({ type: z.enum(PROMOTION_TYPES), ...promotionFields })
  .strict()
  .superRefine((data, ctx) => {
    for (const [path, message] of promotionIssues(data))
      ctx.addIssue({ code: 'custom', path: [path], message });
  });

const { name: _name, ...updatableFields } = promotionFields;
const updatePromotionSchema = z
  .object({
    name: promotionFields.name.optional(),
    ...updatableFields,
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const promotionProductResponseSchema = z.object({
  productId: z.number(),
  product: z.object({
    id: z.number(),
    basePrice: z.number(),
    virtualPrice: z.number(),
    sku: z.string(),
    isPublic: z.boolean(),
    translations: z.array(
      z.object({
        id: z.number(),
        productId: z.number(),
        languageId: z.number(),
        name: z.string(),
        description: z.string(),
      }),
    ),
  }),
});

const flashItemResponseSchema = z.object({
  id: z.number(),
  skuId: z.number(),
  salePrice: z.number(),
  quota: z.number(),
  sold: z.number(),
  perUserLimit: z.number(),
  sku: z
    .object({
      id: z.number(),
      value: z.string(),
      price: z.number(),
      stock: z.number(),
      productId: z.number(),
    })
    .optional(),
});

const promotionResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  type: z.enum(PROMOTION_TYPES),
  discountPercent: z.number(),
  code: z.string().nullable(),
  startAt: z.coerce.string().nullable(),
  endAt: z.coerce.string().nullable(),
  maxUses: z.number().nullable(),
  usedCount: z.number(),
  isActive: z.boolean(),
  discountType: z.enum(DISCOUNT_TYPES),
  discountAmount: z.number().nullable(),
  maxDiscount: z.number().nullable(),
  minOrderValue: z.number(),
  perUserLimit: z.number().nullable(),
  audience: z.enum(AUDIENCES),
  comboType: z.enum(COMBO_TYPES).nullable(),
  comboBuyQty: z.number().nullable(),
  comboGetQty: z.number().nullable(),
  comboPercent: z.number().nullable(),
  comboPrice: z.number().nullable(),
  createdById: z.number(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  products: z.array(promotionProductResponseSchema).optional(),
  flashItems: z.array(flashItemResponseSchema).optional(),
});

/** GĐ2.8: flash sale đang chạy của một sản phẩm, cho trang sản phẩm phía người mua. */
const publicFlashSaleSchema = z.object({
  promotionId: z.number(),
  name: z.string(),
  endAt: z.string().nullable(),
  items: z.array(
    z.object({
      skuId: z.number(),
      salePrice: z.number(),
      basePrice: z.number(),
      quota: z.number(),
      sold: z.number(),
      remaining: z.number(),
      perUserLimit: z.number(),
    }),
  ),
});

export class CreatePromotionDto extends createZodDto(createPromotionSchema) {}
export class UpdatePromotionDto extends createZodDto(updatePromotionSchema) {}
export class PromotionResponseDto extends createZodDto(
  promotionResponseSchema,
) {}
export class PublicFlashSaleDto extends createZodDto(publicFlashSaleSchema) {}
