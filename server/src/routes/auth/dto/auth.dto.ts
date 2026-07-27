import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { User } from '../../../../generated/prisma/client.js';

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

export class LoginDto {
  email!: string;
  password!: string;
}

export class RefreshTokenDto {
  refreshToken!: string;
}

export class LogoutDto {
  refreshToken!: string;
}

// ─── Serializer DTOs (response) ─────────────────────────
const authUserSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phoneNumber: z.string(),
  avatar: z.string().nullable(),
  status: z.string(),
  roleId: z.number(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const authResponseSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  user: authUserSchema,
});

export class AuthUserDto extends createZodDto(authUserSchema) {}
export class AuthResponseDto extends createZodDto(authResponseSchema) {}

export type AuthUser = Omit<User, 'password' | 'totpSecret'>;

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}
