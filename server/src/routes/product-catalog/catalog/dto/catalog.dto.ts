import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const pageQuery = {
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
};

const skuListQuerySchema = z.object({ ...pageQuery, lowOnly: z.enum(['true', 'false']).optional() });

const skuRowSchema = z.object({
  skuId: z.number(),
  productId: z.number(),
  productName: z.string(),
  value: z.string(),
  sellerSku: z.string().nullable(),
  price: z.number(),
  stock: z.number(),
  lowStockThreshold: z.number().nullable(),
  weightGram: z.number().nullable(),
  isPublic: z.boolean(),
  moderationStatus: z.string(),
  // GĐ5.8: gợi ý nhập hàng
  sold30: z.number(),
  daysLeft: z.number().nullable(),
  suggestReorder: z.number(),
});

const skuListResponseSchema = z.object({ items: z.array(skuRowSchema), total: z.number(), page: z.number(), limit: z.number() });

const skuChangeSchema = z
  .object({
    skuId: z.number().int().positive(),
    price: z.number().int().positive().max(1_000_000_000).optional(),
    stock: z.number().int().min(0).max(10_000_000).optional(),
    expectedStock: z.number().int().min(0).optional(),
    lowStockThreshold: z.number().int().min(0).max(100_000).nullable().optional(),
    weightGram: z.number().int().min(1).max(100_000).nullable().optional(),
    sellerSku: z.string().trim().max(64).nullable().optional(),
  })
  .strict();

/** GĐ5.3: lưới sửa nhanh — xem trước (không ghi) rồi áp (ghi một lần, lỗi thì không ghi gì). */
const skuChangesSchema = z
  .object({
    changes: z.array(skuChangeSchema).min(1).max(500),
    reason: z.string().trim().min(1).max(300).optional(),
  })
  .strict()
  .refine((d) => new Set(d.changes.map((c) => c.skuId)).size === d.changes.length, 'Mỗi SKU chỉ một dòng');

const previewRowSchema = z.object({
  skuId: z.number(),
  ok: z.boolean(),
  errors: z.array(z.string()),
  diff: z.array(
    z.object({
      field: z.enum(['price', 'stock', 'lowStockThreshold', 'weightGram', 'sellerSku']),
      before: z.union([z.number(), z.string()]).nullable(),
      after: z.union([z.number(), z.string()]).nullable(),
    }),
  ),
});

const previewResponseSchema = z.object({
  rows: z.array(previewRowSchema),
  valid: z.boolean(),
  changedSkus: z.number(),
});

const applyResponseSchema = z.object({ applied: z.number(), rows: z.array(previewRowSchema) });

const productListQuerySchema = z.object({ ...pageQuery, sort: z.enum(['score_asc', 'score_desc', 'newest']).default('score_asc') });

const productRowSchema = z.object({
  productId: z.number(),
  name: z.string(),
  isPublic: z.boolean(),
  moderationStatus: z.string(),
  skuCount: z.number(),
  totalStock: z.number(),
  minPrice: z.number().nullable(),
  categoryIds: z.array(z.number()),
  score: z.number(),
  missing: z.array(z.object({ key: z.string(), label: z.string(), points: z.number() })),
});

const productListResponseSchema = z.object({
  items: z.array(productRowSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  averageScore: z.number(),
});

/** GĐ5.4: thao tác hàng loạt trên sản phẩm. */
const bulkProductSchema = z
  .object({
    action: z.enum(['HIDE', 'SHOW', 'ADD_CATEGORY', 'REMOVE_CATEGORY', 'APPLY_PROMOTION']),
    productIds: z.array(z.number().int().positive()).min(1).max(500),
    categoryId: z.number().int().positive().optional(),
    promotionId: z.number().int().positive().optional(),
  })
  .strict()
  .refine((d) => !['ADD_CATEGORY', 'REMOVE_CATEGORY'].includes(d.action) || !!d.categoryId, { path: ['categoryId'], message: 'Chọn danh mục' })
  .refine((d) => d.action !== 'APPLY_PROMOTION' || !!d.promotionId, { path: ['promotionId'], message: 'Chọn chương trình khuyến mãi' });

const bulkProductResultSchema = z.object({
  action: z.string(),
  changed: z.number(),
  skipped: z.array(z.object({ productId: z.number(), reason: z.string() })),
});

/** GĐ5.5 */
const attributeSchema = z.object({
  id: z.number(),
  categoryId: z.number(),
  code: z.string(),
  name: z.string(),
  type: z.enum(['TEXT', 'NUMBER', 'SELECT', 'BOOLEAN']),
  options: z.array(z.string()),
  unit: z.string().nullable(),
  required: z.boolean(),
  value: z.union([z.string(), z.number(), z.boolean()]).nullable(),
});
const saveAttributesSchema = z
  .object({
    values: z
      .array(z.object({ attributeId: z.number().int().positive(), value: z.union([z.string().max(200), z.number(), z.boolean()]).nullable() }).strict())
      .max(100),
  })
  .strict();
const filterableAttributeSchema = z.object({
  id: z.number(),
  code: z.string(),
  name: z.string(),
  type: z.enum(['TEXT', 'NUMBER', 'SELECT', 'BOOLEAN']),
  options: z.array(z.string()),
  unit: z.string().nullable(),
});

/** GĐ5.9 */
const stockSubscriptionSchema = z.object({ skuId: z.number(), subscribed: z.boolean() });
const mySubscriptionsQuerySchema = z.object({ skuIds: z.string().regex(/^\d+(,\d+)*$/).max(500).optional() });
const mySubscriptionsSchema = z.object({ skuIds: z.array(z.number()) });

export class ProductAttributeDto extends createZodDto(attributeSchema) {}
export class SaveProductAttributesDto extends createZodDto(saveAttributesSchema) {}
export class FilterableAttributeDto extends createZodDto(filterableAttributeSchema) {}
export class StockSubscriptionDto extends createZodDto(stockSubscriptionSchema) {}
export class MySubscriptionsQueryDto extends createZodDto(mySubscriptionsQuerySchema) {}
export class MySubscriptionsDto extends createZodDto(mySubscriptionsSchema) {}
export class CatalogSkuQueryDto extends createZodDto(skuListQuerySchema) {}
export class CatalogSkuListDto extends createZodDto(skuListResponseSchema) {}
export class CatalogSkuChangesDto extends createZodDto(skuChangesSchema) {}
export class CatalogPreviewDto extends createZodDto(previewResponseSchema) {}
export class CatalogApplyDto extends createZodDto(applyResponseSchema) {}
export class CatalogProductQueryDto extends createZodDto(productListQuerySchema) {}
export class CatalogProductListDto extends createZodDto(productListResponseSchema) {}
export class CatalogBulkProductDto extends createZodDto(bulkProductSchema) {}
export class CatalogBulkProductResultDto extends createZodDto(bulkProductResultSchema) {}
