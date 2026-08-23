import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const PROMOTION_TYPES = ['VOUCHER', 'DISCOUNT', 'FLASH_SALE'] as const;

const createPromotionSchema = z
  .object({
    name: z.string().min(1).max(100),
    type: z.enum(PROMOTION_TYPES),
    discountPercent: z.number().min(1).max(90),
    code: z
      .string()
      .regex(/^[A-Z0-9]{4,20}$/)
      .trim()
      .transform((v) => v.toUpperCase())
      .optional(),
    startAt: z.coerce.date().optional(),
    endAt: z.coerce.date().optional(),
    maxUses: z.number().int().min(1).optional(),
    productIds: z.array(z.number().int().positive()).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.type === 'VOUCHER') {
      if (!data.code) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['code'],
          message: 'Mã giảm giá bắt buộc cho VOUCHER',
        });
      }
      if (data.productIds?.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['productIds'],
          message: 'VOUCHER không chọn sản phẩm cụ thể',
        });
      }
    } else {
      if (data.code) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['code'],
          message: 'Chỉ VOUCHER mới có mã giảm giá',
        });
      }
      if (!data.productIds?.length) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['productIds'],
          message: 'Cần chọn ít nhất một sản phẩm',
        });
      }
      if (data.type === 'FLASH_SALE') {
        if (!data.startAt || !data.endAt) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['startAt'],
            message: 'Flash Sale bắt buộc có thời gian bắt đầu và kết thúc',
          });
        } else if (data.startAt >= data.endAt) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['endAt'],
            message: 'Thời gian kết thúc phải sau thời gian bắt đầu',
          });
        }
      }
    }
    if (data.startAt && data.endAt && data.startAt >= data.endAt) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endAt'],
        message: 'Thời gian kết thúc phải sau thời gian bắt đầu',
      });
    }
  });

const updatePromotionSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    discountPercent: z.number().min(1).max(90).optional(),
    code: z
      .string()
      .regex(/^[A-Z0-9]{4,20}$/)
      .trim()
      .transform((v) => v.toUpperCase())
      .optional(),
    startAt: z.coerce.date().nullish(),
    endAt: z.coerce.date().nullish(),
    maxUses: z.number().int().min(1).optional(),
    isActive: z.boolean().optional(),
    productIds: z.array(z.number().int().positive()).optional(),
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
  createdById: z.number(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  products: z.array(promotionProductResponseSchema).optional(),
});

export class CreatePromotionDto extends createZodDto(createPromotionSchema) {}
export class UpdatePromotionDto extends createZodDto(updatePromotionSchema) {}
export class PromotionResponseDto extends createZodDto(
  promotionResponseSchema,
) {}
