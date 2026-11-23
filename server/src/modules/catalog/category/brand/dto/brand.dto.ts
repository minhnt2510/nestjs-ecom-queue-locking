import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createBrandSchema = z
  .object({
    name: z.string().min(1),
    logo: z.string(),
  })
  .strict();

const updateBrandSchema = z
  .object({
    name: z.string().min(1).optional(),
    logo: z.string().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const brandResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  logo: z.string(),
});

export class CreateBrandDto extends createZodDto(createBrandSchema) {}
export class UpdateBrandDto extends createZodDto(updateBrandSchema) {}
export class BrandResponseDto extends createZodDto(brandResponseSchema) {}
