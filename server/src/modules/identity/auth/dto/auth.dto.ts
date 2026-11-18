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
});

const changePasswordSchema = z
  .object({
    oldPassword: z.string().min(6),
    newPassword: z.string().min(6),
  })
  .strict();

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

const logoutSchema = z.object({
  refreshToken: z.string().min(1),
});

export class LoginDto extends createZodDto(loginSchema) {}
export class RefreshTokenDto extends createZodDto(refreshTokenSchema) {}
export class LogoutDto extends createZodDto(logoutSchema) {}
export class ChangePasswordDto extends createZodDto(changePasswordSchema) {}

// ─── Serializer DTOs (response) ─────────────────────────
const authUserSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phone: z.string(),
  avatar: z.string().nullable(),
  status: z.string(),
  role: z.enum(['ADMIN', 'SELLER', 'BUYER']),
  shop: z.object({ id: z.number(), name: z.string() }).nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const authResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: authUserSchema,
});

const upgradeSellerResponseSchema = z.object({
  message: z.string(),
  accessToken: z.string(),
  refreshToken: z.string(),
});

export class AuthUserDto extends createZodDto(authUserSchema) {}
export class AuthResponseDto extends createZodDto(authResponseSchema) {}
export class UpgradeSellerResponseDto extends createZodDto(
  upgradeSellerResponseSchema,
) {}

export type AuthUser = Omit<User, 'password'> & {
  shop: { id: number; name: string } | null;
};

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

const registerSellerResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});
export class RegisterSellerResponseDto extends createZodDto(
  registerSellerResponseSchema,
) {}
