import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const endAt = z.coerce.string().nullable();

export const shopPageSchema = z.object({
  shopId: z.number(),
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
    discounts: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        percent: z.number(),
        endAt,
      }),
    ),
    flashSales: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        items: z.number(),
        endAt,
        fromCampaign: z.boolean(),
      }),
    ),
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
    campaigns: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        slug: z.string(),
        startAt: z.coerce.string(),
        endAt: z.coerce.string(),
        status: z.string(),
      }),
    ),
  }),
});
export class ShopPageDto extends createZodDto(shopPageSchema) {}
