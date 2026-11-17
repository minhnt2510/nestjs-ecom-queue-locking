import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const httpMethodSchema = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);

const createPermissionSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  path: z.string().min(1),
  method: httpMethodSchema,
});

const updatePermissionSchema = z
  .object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    path: z.string().min(1).optional(),
    method: httpMethodSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Ít nhất một trường cần được cập nhật',
  });

const permissionResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable(),
  path: z.string(),
  method: z.string(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
});

export class CreatePermissionDto extends createZodDto(createPermissionSchema) {}
export class UpdatePermissionDto extends createZodDto(updatePermissionSchema) {}
export class PermissionResponseDto extends createZodDto(
  permissionResponseSchema,
) {}
