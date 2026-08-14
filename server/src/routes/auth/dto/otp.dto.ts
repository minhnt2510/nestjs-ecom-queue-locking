import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const sendOtpSchema = z.object({
  email: z.string().email(),
  type: z.enum(['REGISTER', 'PASSWORD_RESET']),
});

const verifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  type: z.enum(['REGISTER', 'PASSWORD_RESET']),
});

export class SendOtpDto extends createZodDto(sendOtpSchema) {}
export class VerifyOtpDto extends createZodDto(verifyOtpSchema) {}
