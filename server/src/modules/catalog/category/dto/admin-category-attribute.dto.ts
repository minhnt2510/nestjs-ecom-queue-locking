import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const fields = z.object({
  name: z.string().trim().min(1).max(100),
  options: z.array(z.string().trim().min(1).max(100)).max(100).default([]),
  unit: z.string().trim().max(30).nullable().default(null),
  required: z.boolean().default(false),
  filterable: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(10000).default(0),
});
export class CreateAdminCategoryAttributeDto extends createZodDto(
  fields
    .extend({
      code: z
        .string()
        .trim()
        .regex(/^[a-z][a-z0-9_]{0,49}$/),
      type: z.enum(['TEXT', 'NUMBER', 'SELECT', 'BOOLEAN']),
    })
    .strict(),
) {}
export class UpdateAdminCategoryAttributeDto extends createZodDto(
  fields
    .extend({
      expectedUpdatedAt: z.string().datetime(),
    })
    .strict(),
) {}
export class DeleteAdminCategoryAttributeDto extends createZodDto(
  z
    .object({
      expectedUpdatedAt: z.string().datetime(),
    })
    .strict(),
) {}
export class AdminCategoryAttributeResponseDto extends createZodDto(
  fields.extend({
    id: z.number().int(),
    categoryId: z.number().int(),
    code: z.string(),
    type: z.enum(['TEXT', 'NUMBER', 'SELECT', 'BOOLEAN']),
    updatedAt: z.string(),
    usageCount: z.number().int(),
  }),
) {}
