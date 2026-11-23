import { createZodDto } from 'nestjs-zod/dto';
import { z } from 'zod';

export const createAddressSchema = z.object({
  fullName: z.string().min(2),
  phone: z.string().min(9),
  province: z.string().min(2),
  /** GĐ3: mã tỉnh/thành (34 đơn vị). Gửi mã thì `province` tự lấy theo tên chuẩn. */
  provinceCode: z.string().trim().min(2).max(40).nullish(),
  district: z.string().min(2),
  ward: z.string().min(2),
  detail: z.string().min(2),
  isDefault: z.boolean().optional(),
});
export class CreateAddressDto extends createZodDto(createAddressSchema) {}

export const updateAddressSchema = createAddressSchema.partial();
export class UpdateAddressDto extends createZodDto(updateAddressSchema) {}

export const addressResponseSchema = createAddressSchema.extend({
  id: z.number(),
  userId: z.number(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export class AddressResponseDto extends createZodDto(addressResponseSchema) {}
