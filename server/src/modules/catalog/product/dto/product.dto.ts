import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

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
  image: z.string().nullable().optional(),
  optionRefs: z.array(optionRefSchema).default([]),
});

const skuUpdateInputSchema = skuInputSchema.extend({
  id: z.number().int().positive().optional(),
  expectedStock: z.number().int().min(0).optional(),
});

const createProductSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().default(''),
    /** Bỏ trống nếu sản phẩm không thuộc thương hiệu nào (hàng thủ công, hàng tự làm). */
    brandId: z.number().int().positive().nullable().optional(),
    isPublic: z.boolean().optional().default(true),
    categoryIds: z.array(z.number().int().positive()).default([]),
    variants: z.array(variantInputSchema).default([]),
    skus: z.array(skuInputSchema).min(1),
  })
  .strict();

const updateProductSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    /** null để bỏ thương hiệu khỏi sản phẩm. */
    brandId: z.number().int().positive().nullable().optional(),
    isPublic: z.boolean().optional(),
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
  image: z.string().nullable(),
  productId: z.number(),
  deletedAt: z.coerce.string().nullable().optional(),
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
  name: z.string(),
  description: z.string(),
  /** Giá hiển thị = giá SKU thấp nhất đang bán */
  price: z.number(),
  attributes: z.record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean()]),
  ),
  isPublic: z.boolean(),
  moderationStatus: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
  brandId: z.number().nullable(),
  sellerId: z.number(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  variants: z.array(variantResponseSchema),
  skus: z.array(skuResponseSchema),
  categories: z.array(
    z.object({
      productId: z.number(),
      categoryId: z.number(),
      category: z.object({
        id: z.number(),
        name: z.string(),
        parentId: z.number().nullable(),
      }),
    }),
  ),
  brand: z
    .object({
      id: z.number(),
      name: z.string(),
      logo: z.string(),
    })
    .nullable(),
  seller: z
    .object({
      id: z.number(),
      name: z.string(),
      avatar: z.string().nullable(),
      shop: z
        .object({
          name: z.string(),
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

export class CreateProductDto extends createZodDto(createProductSchema) {}
export class UpdateProductDto extends createZodDto(updateProductSchema) {}
export class ProductResponseDto extends createZodDto(productResponseSchema) {}
export class ProductListResponseDto extends createZodDto(
  productListResponseSchema,
) {}

/** A2.4: Admin duyệt / từ chối sản phẩm. */
const moderateProductSchema = z
  .object({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
    note: z.string().trim().max(300).optional(),
  })
  .strict();
export class ModerateProductDto extends createZodDto(moderateProductSchema) {}
