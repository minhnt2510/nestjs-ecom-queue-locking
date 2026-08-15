import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createCategorySchema = z
  .object({
    parentCategoryId: z.number().int().positive().optional(),
  })
  .strict();

const updateCategorySchema = z
  .object({
    parentCategoryId: z.number().int().positive().nullable().optional(),
  })
  .strict()
  .refine((data) => data.parentCategoryId !== undefined, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const upsertCategoryTranslationSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().default(''),
  })
  .strict();

const categoryTranslationResponseSchema = z.object({
  id: z.number(),
  categoryId: z.number(),
  languageId: z.number(),
  name: z.string(),
  description: z.string(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const categoryResponseSchema = z.object({
  id: z.number(),
  parentCategoryId: z.number().nullable(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  translations: z.array(categoryTranslationResponseSchema),
});

export class CreateCategoryDto extends createZodDto(createCategorySchema) {}
export class UpdateCategoryDto extends createZodDto(updateCategorySchema) {}
export class UpsertCategoryTranslationDto extends createZodDto(
  upsertCategoryTranslationSchema,
) {}
export class CategoryResponseDto extends createZodDto(categoryResponseSchema) {}
export class CategoryTranslationResponseDto extends createZodDto(
  categoryTranslationResponseSchema,
) {}
