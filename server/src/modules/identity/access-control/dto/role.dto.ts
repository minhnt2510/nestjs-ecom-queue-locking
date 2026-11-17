import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createRoleSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

const updateRoleSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const assignPermissionsSchema = z.object({
  permissionIds: z.array(z.number().int().positive()).min(1),
});

const permissionInRoleSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  path: z.string(),
  method: z.string(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const roleResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

const roleDetailResponseSchema = roleResponseSchema.extend({
  permissions: z.array(permissionInRoleSchema),
});

export class CreateRoleDto extends createZodDto(createRoleSchema) {}
export class UpdateRoleDto extends createZodDto(updateRoleSchema) {}
export class AssignPermissionsDto extends createZodDto(
  assignPermissionsSchema,
) {}
export class RoleResponseDto extends createZodDto(roleResponseSchema) {}
export class RoleDetailResponseDto extends createZodDto(
  roleDetailResponseSchema,
) {}
