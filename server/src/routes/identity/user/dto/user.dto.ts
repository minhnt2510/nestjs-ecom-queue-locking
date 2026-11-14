import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const userStatusSchema = z.enum(['ACTIVE', 'BLOCKED']);

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  phoneNumber: z.string().min(1),
  roleId: z.number().int().positive(),
  status: userStatusSchema.optional(),
});

const updateUserSchema = z
  .object({
    email: z.string().email().optional(),
    name: z.string().min(1).optional(),
    phoneNumber: z.string().min(1).optional(),
    avatar: z.string().optional(),
    roleId: z.number().int().positive().optional(),
    status: userStatusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const roleInUserSchema = z.object({
  id: z.number(),
  name: z.string(),
});

const userResponseSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phoneNumber: z.string(),
  /** @nullable */
  shopName: z.string().nullish(),
  avatar: z.string().nullable(),
  status: userStatusSchema,
  roleId: z.number(),
  role: roleInUserSchema.nullable(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

export class CreateUserDto extends createZodDto(createUserSchema) {}
export class UpdateUserDto extends createZodDto(updateUserSchema) {}
export class UserResponseDto extends createZodDto(userResponseSchema) {}

const blockUserSchema = z.object({ block: z.boolean() });
export class BlockUserDto extends createZodDto(blockUserSchema) {}
