import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createCategorySchema = z
  .object({
    name: z.string().min(1),
    parentId: z.number().int().positive().optional(),
  })
  .strict();

const updateCategorySchema = z
  .object({
    name: z.string().min(1).optional(),
    parentId: z.number().int().positive().nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

/** Định nghĩa thuộc tính của danh mục (lưu Json trên Category). */
const categoryAttributeSchema = z.object({
  code: z.string(),
  name: z.string(),
  type: z.enum(['TEXT', 'NUMBER', 'SELECT', 'BOOLEAN']),
  options: z.array(z.string()),
  unit: z.string().nullable(),
  required: z.boolean(),
  filterable: z.boolean(),
});

const categoryResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  parentId: z.number().nullable(),
  attributes: z.array(categoryAttributeSchema).optional(),
});

export class CreateCategoryDto extends createZodDto(createCategorySchema) {}
export class UpdateCategoryDto extends createZodDto(updateCategorySchema) {}
export class CategoryResponseDto extends createZodDto(categoryResponseSchema) {}
