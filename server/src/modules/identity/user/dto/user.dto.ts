import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const userStatusSchema = z.enum(['ACTIVE', 'BLOCKED']);
const userRoleSchema = z.enum(['ADMIN', 'SELLER', 'BUYER']);

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  phone: z.string().min(1),
  role: userRoleSchema,
  status: userStatusSchema.optional(),
});

const updateUserSchema = z
  .object({
    email: z.string().email().optional(),
    name: z.string().min(1).optional(),
    phone: z.string().min(1).optional(),
    avatar: z.string().optional(),
    role: userRoleSchema.optional(),
    status: userStatusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const userResponseSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phone: z.string(),
  /** @nullable */
  shopName: z.string().nullish(),
  avatar: z.string().nullable(),
  status: userStatusSchema,
  role: userRoleSchema,
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

export class CreateUserDto extends createZodDto(createUserSchema) {}
export class UpdateUserDto extends createZodDto(updateUserSchema) {}
export class UserResponseDto extends createZodDto(userResponseSchema) {}

const blockUserSchema = z.object({ block: z.boolean() });
export class BlockUserDto extends createZodDto(blockUserSchema) {}
