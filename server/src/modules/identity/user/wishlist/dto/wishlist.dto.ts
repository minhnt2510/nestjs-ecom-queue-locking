import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { ProductResponseDto } from '../../../../catalog/product/dto/product.dto.js';

/** `id` = productId (sản phẩm yêu thích lưu ở User.wishlistProductIds). */
const wishlistItemResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  productId: z.number(),
  product: ProductResponseDto.schema,
});

export class WishlistItemResponseDto extends createZodDto(
  wishlistItemResponseSchema,
) {}
