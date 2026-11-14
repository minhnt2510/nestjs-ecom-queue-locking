import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const sendOtpSchema = z.object({
  email: z.string().email(),
  type: z.enum(['REGISTER', 'PASSWORD_RESET', 'LOGIN_OTP']),
});

const verifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  type: z.enum(['REGISTER', 'PASSWORD_RESET', 'LOGIN_OTP']),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const emailOtpLoginSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  deviceToken: z.string().optional(),
});

const resetPasswordSchema = z
  .object({
    email: z.string().email(),
    code: z.string().length(6),
    password: z.string().min(6),
    confirmPassword: z.string().min(6),
  })
  .strict()
  .superRefine(({ password, confirmPassword }, ctx) => {
    if (password !== confirmPassword) {
      ctx.addIssue({
        code: 'custom',
        message: 'Mật khẩu và xác nhận mật khẩu không khớp',
        path: ['confirmPassword'],
      });
    }
  });

export class SendOtpDto extends createZodDto(sendOtpSchema) {}
export class VerifyOtpDto extends createZodDto(verifyOtpSchema) {}
export class ForgotPasswordDto extends createZodDto(forgotPasswordSchema) {}
export class ResetPasswordDto extends createZodDto(resetPasswordSchema) {}
export class EmailOtpLoginDto extends createZodDto(emailOtpLoginSchema) {}
