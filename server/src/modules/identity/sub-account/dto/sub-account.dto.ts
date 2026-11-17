import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createSubAccountSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  password: z.string().min(6),
  phoneNumber: z.string().min(10),
  roleId: z.number().int().positive(),
});

const updateSubAccountSchema = z.object({
  name: z.string().min(1).optional(),
  phoneNumber: z.string().min(10).optional(),
  roleId: z.number().int().positive().optional(),
  status: z.enum(['ACTIVE', 'BLOCKED']).optional(),
  password: z.string().min(6).optional(),
});

const subAccountResponseSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phoneNumber: z.string(),
  status: z.string(),
  roleId: z.number(),
  role: z.object({
    id: z.number(),
    name: z.string(),
  }),
  createdAt: z.coerce.string(),
});

export class CreateSubAccountDto extends createZodDto(createSubAccountSchema) {}
export class UpdateSubAccountDto extends createZodDto(updateSubAccountSchema) {}
export class SubAccountResponseDto extends createZodDto(
  subAccountResponseSchema,
) {}
