import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { SLA_LIMITS } from '../../../../domain/orders/order-sla.js';

export const shopSettingsResponseSchema = z.object({
  id: z.number(),
  sellerId: z.number(),
  logo: z.string().nullable(),
  banner: z.string().nullable(),
  description: z.string().nullable(),
  pickupAddress: z.string().nullable(),
  pickupProvinceCode: z.string().nullable(),
  shippingProvider: z.enum(['SELF', 'SIM']),
  autoHideOutOfStock: z.boolean().optional(),
  confirmHours: z.number().int(),
  handoverHours: z.number().int(),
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
  /** GĐ3: tỉnh/thành lấy hàng (tính phí ship) và cách giao: SIM = qua hãng (mô phỏng), SELF = shop tự giao. */
  pickupProvinceCode: z.string().trim().min(2).max(40).optional().nullable(),
  shippingProvider: z.enum(['SELF', 'SIM']).optional(),
  /** GĐ5.8: hết hàng mọi phân loại thì tự ẩn sản phẩm, nhập lại thì tự hiện */
  autoHideOutOfStock: z.boolean().optional(),
  /** GĐ4.4: hạn xác nhận (giờ, tính từ lúc đặt) và hạn bàn giao (giờ, tính từ lúc xác nhận) của shop */
  confirmHours: z
    .number()
    .int()
    .min(SLA_LIMITS.confirmHours.min)
    .max(SLA_LIMITS.confirmHours.max)
    .optional(),
  handoverHours: z
    .number()
    .int()
    .min(SLA_LIMITS.handoverHours.min)
    .max(SLA_LIMITS.handoverHours.max)
    .optional(),
  shippingChannels: z.any().optional().nullable(),
  operatingHours: z.any().optional().nullable(),
  vacationMode: z.boolean().optional(),
  chatEnabled: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
});
export class UpdateShopSettingsDto extends createZodDto(
  updateShopSettingsSchema,
) {}
