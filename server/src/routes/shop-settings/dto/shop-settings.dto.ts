import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const shopSettingsResponseSchema = z.object({
  id: z.number(),
  sellerId: z.number(),
  logo: z.string().nullable(),
  banner: z.string().nullable(),
  description: z.string().nullable(),
  pickupAddress: z.string().nullable(),
  shippingChannels: z.any().nullable(),
  operatingHours: z.any().nullable(),
  vacationMode: z.boolean(),
  chatEnabled: z.boolean(),
  notificationsEnabled: z.boolean(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});
export class ShopSettingsResponseDto extends createZodDto(
  shopSettingsResponseSchema,
) {}

export const updateShopSettingsSchema = z.object({
  logo: z.string().optional().nullable(),
  banner: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  pickupAddress: z.string().optional().nullable(),
  shippingChannels: z.any().optional().nullable(),
  operatingHours: z.any().optional().nullable(),
  vacationMode: z.boolean().optional(),
  chatEnabled: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
});
export class UpdateShopSettingsDto extends createZodDto(
  updateShopSettingsSchema,
) {}
