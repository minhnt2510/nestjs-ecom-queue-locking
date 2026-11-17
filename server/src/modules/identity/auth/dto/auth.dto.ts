import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { User } from '../../../../../generated/prisma/client.js';

const registerSchema = z
  .object({
    email: z.string().email(),
    name: z.string().min(1),
    password: z.string().min(6),
    confirmPassword: z.string().min(6),
    phoneNumber: z.string().min(10).max(15),
  })
  .strict()
  .superRefine(({ password, confirmPassword }, ctx) => {
    if (password !== confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        message: 'Password and confirm password do not match',
        path: ['confirmPassword'],
      });
    }
  });

export class RegisterDto extends createZodDto(registerSchema) {}

const registerSellerSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(6),
    confirmPassword: z.string().min(6),
    phoneNumber: z.string().min(10).max(15),
    name: z.string().min(1),
    shopName: z.string().min(2).max(100),
    citizenId: z.string().min(9).max(12),
    address: z.string().min(5),
  })
  .strict()
  .superRefine(({ password, confirmPassword }, ctx) => {
    if (password !== confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        message: 'Password and confirm password do not match',
        path: ['confirmPassword'],
      });
    }
  });

export class RegisterSellerDto extends createZodDto(registerSellerSchema) {}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  deviceToken: z.string().optional(),
  totpCode: z.string().length(6).optional(),
});

const activate2faSchema = z.object({
  secret: z.string().min(16),
  code: z.string().length(6),
});

const disable2faSchema = z.object({
  code: z.string().length(6),
});

const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(6),
    newPassword: z.string().min(6),
  })
  .strict();

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
  deviceToken: z.string().optional(),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(1),
});

export class LoginDto extends createZodDto(loginSchema) {}
export class RefreshTokenDto extends createZodDto(refreshTokenSchema) {}
export class LogoutDto extends createZodDto(logoutSchema) {}
export class Activate2faDto extends createZodDto(activate2faSchema) {}
export class Disable2faDto extends createZodDto(disable2faSchema) {}
export class ChangePasswordDto extends createZodDto(changePasswordSchema) {}

// ─── Serializer DTOs (response) ─────────────────────────
const authUserSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phoneNumber: z.string(),
  shopName: z.string().nullable(),
  avatar: z.string().nullable(),
  status: z.string(),
  roleId: z.number(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const authResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  deviceToken: z.string().optional(),
  user: authUserSchema,
});

const enable2faResponseSchema = z.object({
  secret: z.string(),
  otpauthUrl: z.string(),
});

const upgradeSellerResponseSchema = z.object({
  message: z.string(),
  accessToken: z.string(),
  refreshToken: z.string(),
});

export class AuthUserDto extends createZodDto(authUserSchema) {}
export class AuthResponseDto extends createZodDto(authResponseSchema) {}
export class Enable2faResponseDto extends createZodDto(
  enable2faResponseSchema,
) {}
export class UpgradeSellerResponseDto extends createZodDto(
  upgradeSellerResponseSchema,
) {}

export type AuthUser = Omit<User, 'password' | 'totpSecret'>;

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  deviceToken?: string;
  user: AuthUser;
}

const registerSellerResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export class RegisterSellerResponseDto extends createZodDto(
  registerSellerResponseSchema,
) {}
