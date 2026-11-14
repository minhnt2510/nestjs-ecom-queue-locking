import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createLanguageSchema = z.object({
  name: z.string().min(1),
  code: z.string().min(1).max(10),
});

const updateLanguageSchema = z
  .object({
    name: z.string().min(1).optional(),
    code: z.string().min(1).max(10).optional(),
  })
  .strict()
  .refine((data) => data.name !== undefined || data.code !== undefined, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const languageResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  code: z.string(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

export class CreateLanguageDto extends createZodDto(createLanguageSchema) {}
export class UpdateLanguageDto extends createZodDto(updateLanguageSchema) {}
export class LanguageResponseDto extends createZodDto(languageResponseSchema) {}
