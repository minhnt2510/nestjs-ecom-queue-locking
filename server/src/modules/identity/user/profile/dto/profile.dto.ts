import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const updateProfileSchema = z
  .object({
    name: z.string().min(1).optional(),
    phone: z.string().min(10).max(15).optional(),
    avatar: z.string().optional(),
    shopName: z.string().min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const profileResponseSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phone: z.string(),
  /** @nullable */
  shopName: z.string().nullish(),
  /** @nullable */
  avatar: z.string().nullish(),
  status: z.string(),
  role: z.enum(['ADMIN', 'SELLER', 'BUYER']),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

export class UpdateProfileDto extends createZodDto(updateProfileSchema) {}
export class ProfileResponseDto extends createZodDto(profileResponseSchema) {}
