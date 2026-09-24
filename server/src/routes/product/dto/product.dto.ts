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
  price: z.number().positive(),
  stock: z.number().int().min(0),
  images: z.array(z.string()).default([]),
  optionRefs: z.array(optionRefSchema).default([]),
});

const createProductSchema = z
  .object({
    basePrice: z.number().positive(),
    virtualPrice: z.number().positive(),
    brandId: z.number().int().positive(),
    isPublic: z.boolean().optional().default(true),
    translations: z.array(translationInputSchema).min(1),
    categoryIds: z.array(z.number().int().positive()).default([]),
    variants: z.array(variantInputSchema).default([]),
    skus: z.array(skuInputSchema).min(1),
  })
  .strict();

const updateProductSchema = z
  .object({
    basePrice: z.number().positive().optional(),
    virtualPrice: z.number().positive().optional(),
    brandId: z.number().int().positive().optional(),
    isPublic: z.boolean().optional(),
    translations: z.array(translationInputSchema).min(1).optional(),
    categoryIds: z.array(z.number().int().positive()).optional(),
    variants: z.array(variantInputSchema).min(1).optional(),
    skus: z.array(skuInputSchema).min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  })
  .refine((data) => data.skus === undefined || data.variants !== undefined, {
    message: 'skus chỉ được cập nhật cùng variants',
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

const moderateProductSchema = z.object({
  status: z.enum(['PENDING', 'APPROVED', 'REJECTED']),
});
export class ModerateProductDto extends createZodDto(moderateProductSchema) {}
