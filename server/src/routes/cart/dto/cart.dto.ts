import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const addCartItemSchema = z
  .object({
    skuId: z.number().int().positive(),
    quantity: z.number().int().min(1),
  })
  .strict();

const updateCartItemSchema = z
  .object({
    quantity: z.number().int().min(1),
  })
  .strict();

const cartTranslationSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  language: z.object({ id: z.number(), name: z.string(), code: z.string() }),
});

const cartItemResponseSchema = z.object({
  id: z.number(),
  quantity: z.number(),
  promotionPercent: z.number().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  sku: z.object({
    id: z.number(),
    value: z.string(),
    price: z.number(),
    stock: z.number(),
    images: z.any(),
    product: z.object({
      id: z.number(),
      sku: z.string(),
      isPublic: z.boolean(),
      translations: z.array(cartTranslationSchema),
      brand: z.object({
        id: z.number(),
        logo: z.string(),
        translations: z.array(cartTranslationSchema),
      }),
    }),
  }),
});

const cartGroupResponseSchema = z.object({
  shopId: z.number(),
  shopName: z.string(),
  items: z.array(cartItemResponseSchema),
});

export class AddCartItemDto extends createZodDto(addCartItemSchema) {}
export class UpdateCartItemDto extends createZodDto(updateCartItemSchema) {}
export class CartGroupResponseDto extends createZodDto(cartGroupResponseSchema) {}
