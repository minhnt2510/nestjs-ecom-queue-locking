import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const collectionInputSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    productIds: z.array(z.number().int().positive()).max(30),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict();
export class CreateCollectionDto extends createZodDto(collectionInputSchema) {}
export class UpdateCollectionDto extends createZodDto(collectionInputSchema.partial().strict()) {}

export const collectionSchema = z.object({
  id: z.number(),
  shopId: z.number(),
  name: z.string(),
  productIds: z.array(z.number()),
  sortOrder: z.number(),
  isActive: z.boolean(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});
export class CollectionDto extends createZodDto(collectionSchema) {}

const productCard = z.object({ id: z.number(), name: z.string(), price: z.number(), image: z.string().nullable() });
const endAt = z.coerce.string().nullable();

export const shopPageSchema = z.object({
  shopId: z.number(),
  collections: z.array(z.object({ id: z.number(), name: z.string(), products: z.array(productCard) })),
  promotions: z.object({
    vouchers: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        code: z.string(),
        kind: z.enum(['PERCENT', 'AMOUNT', 'FREESHIP']),
        percent: z.number().nullable(),
        amount: z.number().nullable(),
        maxDiscount: z.number().nullable(),
        minOrderValue: z.number(),
        endAt,
      }),
    ),
    discounts: z.array(z.object({ id: z.number(), name: z.string(), percent: z.number(), endAt })),
    flashSales: z.array(z.object({ id: z.number(), name: z.string(), items: z.number(), endAt, fromCampaign: z.boolean() })),
    combos: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        comboType: z.string().nullable(),
        buyQty: z.number().nullable(),
        getQty: z.number().nullable(),
        percent: z.number().nullable(),
        price: z.number().nullable(),
        endAt,
      }),
    ),
    campaigns: z.array(z.object({ id: z.number(), name: z.string(), slug: z.string(), startAt: z.coerce.string(), endAt: z.coerce.string(), status: z.string() })),
  }),
});
export class ShopPageDto extends createZodDto(shopPageSchema) {}
