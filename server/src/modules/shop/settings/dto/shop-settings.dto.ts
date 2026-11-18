import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const shopSettingsResponseSchema = z.object({
  id: z.number(),
  sellerId: z.number(),
  logo: z.string().nullable(),
  banner: z.string().nullable(),
  description: z.string().nullable(),
  pickupAddress: z.string().nullable(),
  pickupProvinceCode: z.string().nullable(),
  vacationMode: z.boolean(),
  /** Hằng số chung của sàn (không còn cài đặt riêng theo shop) — chỉ để hiển thị */
  shippingProvider: z.enum(['SELF', 'SIM']),
  confirmHours: z.number().int(),
  handoverHours: z.number().int(),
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
  /** GĐ3: tỉnh/thành lấy hàng (tính phí ship). */
  pickupProvinceCode: z.string().trim().min(2).max(40).optional().nullable(),
  vacationMode: z.boolean().optional(),
});
export class UpdateShopSettingsDto extends createZodDto(
  updateShopSettingsSchema,
) {}
