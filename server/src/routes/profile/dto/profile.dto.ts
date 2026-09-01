import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const updateProfileSchema = z
  .object({
    name: z.string().min(1).optional(),
    phoneNumber: z.string().min(10).max(15).optional(),
    avatar: z.string().optional(),
    gender: z.enum(['MALE', 'FEMALE', 'OTHER']).optional(),
    dateOfBirth: z.coerce.date().optional(),
    shopName: z.string().min(1).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });


const upsertUserTranslationSchema = z
  .object({
    address: z.string().optional(),
    description: z.string().optional(),
  })
  .strict()
  .refine((data) => data.address !== undefined || data.description !== undefined, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const profileResponseSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phoneNumber: z.string(),
  /** @nullable */
  shopName: z.string().nullish(),
  /** @nullable */
  avatar: z.string().nullish(),
  /** @nullable */
  gender: z.string().nullish(),
  /** @nullable */
  dateOfBirth: z.union([z.string(), z.date()]).nullish(),
  status: z.string(),
  roleId: z.number(),
  role: z.object({ id: z.number(), name: z.string() }).optional(),
  twoFactorEnabled: z.boolean(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const userTranslationResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  languageId: z.number(),
  address: z.string().nullable(),
  description: z.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

export class UpdateProfileDto extends createZodDto(updateProfileSchema) {}
export class UpsertUserTranslationDto extends createZodDto(
  upsertUserTranslationSchema,
) {}
export class ProfileResponseDto extends createZodDto(profileResponseSchema) {}
export class UserTranslationResponseDto extends createZodDto(
  userTranslationResponseSchema,
) {}

// ─── Shop Settings ────────────────────────────────────────────────────────────

const shopSettingsSchema = z
  .object({
    shopName: z.string().min(1).optional(),
    address: z.string().optional(),
    citizenId: z.string().optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const shopSettingsResponseSchema = z.object({
  id: z.number(),
  shopName: z.string().nullish(),
  address: z.string().nullish(),
  /** @nullable */
  citizenId: z.string().nullish(),
});

export class ShopSettingsDto extends createZodDto(shopSettingsSchema) {}
export class ShopSettingsResponseDto extends createZodDto(shopSettingsResponseSchema) {}
