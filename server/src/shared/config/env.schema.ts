import { z } from 'zod';

export const envSchema = z.object({
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z
    .string()
    .min(32)
    .default('your-secret-key-change-in-production'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32)
    .default('your-refresh-secret-key-change-in-production'),
  OTP_EXPIRES_IN: z.string().default('5m'),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z
    .string()
    .default('Khoa Luan Tot Nghiep <onboarding@resend.dev>'),
});

export type Env = z.infer<typeof envSchema>;
