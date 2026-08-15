import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createBrandSchema = z.object({
  logo: z.string().url(),
});

const updateBrandSchema = z
  .object({
    logo: z.string().url().optional(),
  })
  .strict()
  .refine((data) => data.logo !== undefined, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const upsertBrandTranslationSchema = z
  .object({
    name: z.string().min(1),
    description: z.string().default(''),
  })
  .strict();

const brandTranslationResponseSchema = z.object({
  id: z.number(),
  brandId: z.number(),
  languageId: z.number(),
  name: z.string(),
  description: z.string(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const brandResponseSchema = z.object({
  id: z.number(),
  logo: z.string(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  translations: z.array(brandTranslationResponseSchema),
});

export class CreateBrandDto extends createZodDto(createBrandSchema) {}
export class UpdateBrandDto extends createZodDto(updateBrandSchema) {}
export class UpsertBrandTranslationDto extends createZodDto(
  upsertBrandTranslationSchema,
) {}
export class BrandResponseDto extends createZodDto(brandResponseSchema) {}
export class BrandTranslationResponseDto extends createZodDto(
  brandTranslationResponseSchema,
) {}
