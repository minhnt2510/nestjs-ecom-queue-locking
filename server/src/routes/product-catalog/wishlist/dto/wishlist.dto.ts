import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ProductResponseDto } from '../../product/dto/product.dto.js';

const wishlistItemResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  productId: z.number(),
  createdAt: z.coerce.string(),
  product: ProductResponseDto.schema,
});

export class WishlistItemResponseDto extends createZodDto(
  wishlistItemResponseSchema,
) {}
