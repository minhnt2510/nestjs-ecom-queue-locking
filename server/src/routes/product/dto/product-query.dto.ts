import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const productListQuerySchema = z.object({
  brandId: z.coerce.number().int().positive().optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  keyword: z.string().optional(),
  sortBy: z.enum(['price', 'createdAt']).optional().default('createdAt'),
  order: z.enum(['asc', 'desc']).optional().default('desc'),
});

export class ProductListQueryDto extends createZodDto(productListQuerySchema) {}
