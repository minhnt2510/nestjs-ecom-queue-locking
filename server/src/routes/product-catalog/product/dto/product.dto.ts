import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const translationInputSchema = z.object({
  languageId: z.number().int().positive(),
  name: z.string().min(1),
  description: z.string().default(''),
});

const optionInputSchema = z.object({
  value: z.string().min(1),
});

const variantInputSchema = z.object({
  name: z.string().min(1),
  options: z.array(optionInputSchema).min(1),
});

const optionRefSchema = z.object({
  variantIndex: z.number().int().min(0),
  optionIndex: z.number().int().min(0),
});

const skuInputSchema = z.object({
  value: z.string().min(1),
  price: z.number().int('Giá phải là số nguyên đồng').positive(),
  stock: z.number().int().min(0),
  images: z.array(z.string()).default([]),
  optionRefs: z.array(optionRefSchema).default([]),
  // GĐ1.11: thông tin vận hành (tùy chọn; cân nặng/kích thước dùng báo giá ship ở GĐ3)
  sellerSku: z.string().trim().max(64).nullable().optional(),
  barcode: z.string().trim().max(64).nullable().optional(),
  weightGram: z.number().int().min(1).max(1_000_000).nullable().optional(),
  lengthCm: z.number().int().min(1).max(1000).nullable().optional(),
  widthCm: z.number().int().min(1).max(1000).nullable().optional(),
  heightCm: z.number().int().min(1).max(1000).nullable().optional(),
  lowStockThreshold: z.number().int().min(0).max(100_000).nullable().optional(),
});

const skuUpdateInputSchema = skuInputSchema.extend({
  id: z.number().int().positive().optional(),
  expectedStock: z.number().int().min(0).optional(),
});

const createProductSchema = z
  .object({
    basePrice: z.number().int('Giá phải là số nguyên đồng').positive(),
    virtualPrice: z.number().int('Giá phải là số nguyên đồng').positive(),
    brandId: z.number().int().positive(),
    isPublic: z.boolean().optional().default(true),
    /** GĐ5.6: lưu nháp (luôn ẩn); có `publishAt` thì tự đăng lúc đó. */
    isDraft: z.boolean().optional().default(false),
    publishAt: z.coerce.date().nullish(),
    translations: z.array(translationInputSchema).min(1),
    categoryIds: z.array(z.number().int().positive()).default([]),
    variants: z.array(variantInputSchema).default([]),
    skus: z.array(skuInputSchema).min(1),
  })
  .strict();

const updateProductSchema = z
  .object({
    basePrice: z
      .number()
      .int('Giá phải là số nguyên đồng')
      .positive()
      .optional(),
    virtualPrice: z
      .number()
      .int('Giá phải là số nguyên đồng')
      .positive()
      .optional(),
    brandId: z.number().int().positive().optional(),
    isPublic: z.boolean().optional(),
    isDraft: z.boolean().optional(),
    publishAt: z.coerce.date().nullish(),
    translations: z.array(translationInputSchema).min(1).optional(),
    categoryIds: z.array(z.number().int().positive()).optional(),
    variants: z.array(variantInputSchema).optional(),
    skus: z.array(skuUpdateInputSchema).min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  })
  .refine((data) => data.skus === undefined || data.variants !== undefined, {
    message: 'skus chỉ được cập nhật cùng variants',
  })
  .refine((data) => data.variants === undefined || data.skus !== undefined, {
    message: 'Cập nhật phân loại cần gửi đầy đủ danh sách SKU',
  });

const translationResponseSchema = z.object({
  id: z.number(),
  productId: z.number(),
  languageId: z.number(),
  name: z.string(),
  description: z.string(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  language: z.object({
    id: z.number(),
    name: z.string(),
    code: z.string(),
  }),
});

const optionResponseSchema = z.object({
  id: z.number(),
  value: z.string(),
  variantId: z.number(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const variantResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  productId: z.number(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  options: z.array(optionResponseSchema),
});

const skuResponseSchema = z.object({
  id: z.number(),
  value: z.string(),
  price: z.number(),
  stock: z.number(),
  images: z.any(),
  productId: z.number(),
  sellerSku: z.string().nullable().optional(),
  barcode: z.string().nullable().optional(),
  weightGram: z.number().nullable().optional(),
  lengthCm: z.number().nullable().optional(),
  widthCm: z.number().nullable().optional(),
  heightCm: z.number().nullable().optional(),
  lowStockThreshold: z.number().nullable().optional(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  variantOptions: z.array(
    z.object({
      skuId: z.number(),
      variantOptionId: z.number(),
      variantOption: z.object({
        id: z.number(),
        value: z.string(),
        variantId: z.number(),
        variant: z.object({
          id: z.number(),
          name: z.string(),
          productId: z.number(),
        }),
      }),
    }),
  ),
});

const productResponseSchema = z.object({
  id: z.number(),
  basePrice: z.number(),
  virtualPrice: z.number(),
  sku: z.string(),
  isPublic: z.boolean(),
  moderationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  // GĐ5.6
  isDraft: z.boolean().optional(),
  publishAt: z.preprocess(
    (v) => (v instanceof Date ? v.toISOString() : v),
    z.string().nullable().optional(),
  ),
  contentVersion: z.number().optional(),
  brandId: z.number(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  translations: z.array(translationResponseSchema),
  variants: z.array(variantResponseSchema),
  skus: z.array(skuResponseSchema),
  categories: z.array(
    z.object({
      productId: z.number(),
      categoryId: z.number(),
      category: z.object({
        id: z.number(),
        parentCategoryId: z.number().nullable(),
        translations: z.array(
          z.object({
            id: z.number(),
            categoryId: z.number(),
            languageId: z.number(),
            name: z.string(),
            description: z.string(),
          }),
        ),
      }),
    }),
  ),
  brand: z.object({
    id: z.number(),
    logo: z.string(),
    translations: z.array(
      z.object({
        id: z.number(),
        brandId: z.number(),
        languageId: z.number(),
        name: z.string(),
        description: z.string(),
      }),
    ),
  }),
  createdBy: z
    .object({
      id: z.number(),
      shopName: z.string().nullable(),
      avatar: z.string().nullable(),
      shopSetting: z
        .object({
          logo: z.string().nullable().optional(),
          vacationMode: z.boolean().optional(),
          pickupAddress: z.string().nullable().optional(),
          pickupProvinceCode: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
  reviewSummary: z
    .object({
      average: z.number(),
      count: z.number(),
    })
    .optional(),
  /** Đã bán: số lượng trong đơn đã giao trừ phần đã hoàn trả */
  soldCount: z.number().optional(),
});

const productListResponseSchema = z.object({
  data: z.array(productResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const upsertProductTranslationSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().default(''),
  })
  .strict();

export class CreateProductDto extends createZodDto(createProductSchema) {}
export class UpdateProductDto extends createZodDto(updateProductSchema) {}
export class ProductResponseDto extends createZodDto(productResponseSchema) {}
export class ProductListResponseDto extends createZodDto(
  productListResponseSchema,
) {}
export class UpsertProductTranslationDto extends createZodDto(
  upsertProductTranslationSchema,
) {}

/**
 * A2.4–A2.5: Admin duyệt đúng phiên bản nội dung đang xem. Seller sửa nội dung sau khi Admin mở trang
 * (`contentVersion` đã tăng) thì lệnh duyệt bị từ chối 409, không duyệt nhầm bản cũ.
 */
const moderateProductSchema = z
  .object({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
    contentVersion: z.number().int().positive(),
    note: z.string().trim().max(300).optional(),
  })
  .strict();
export class ModerateProductDto extends createZodDto(moderateProductSchema) {}
