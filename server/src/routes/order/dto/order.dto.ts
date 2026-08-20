import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createOrderSchema = z
  .object({
    cartItemIds: z.array(z.number().int().positive()).min(1).optional(),
  })
  .strict();

const updateOrderStatusSchema = z
  .object({
    status: z.enum([
      'PENDING_CONFIRMATION',
      'PENDING_PICKUP',
      'PENDING_DELIVERY',
      'DELIVERED',
      'RETURNED',
      'CANCELLED',
    ]),
  })
  .strict();

const orderSnapshotSchema = z.object({
  id: z.number(),
  productName: z.string(),
  price: z.number(),
  images: z.any(),
  skuValue: z.string(),
  quantity: z.number(),
  skuId: z.number(),
  orderId: z.number(),
  createdAt: z.coerce.string(),
});

const orderResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  status: z.string(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  snapshots: z.array(orderSnapshotSchema),
  user: z
    .object({
      id: z.number(),
      name: z.string(),
      email: z.string(),
    })
    .optional(),
});

export class CreateOrderDto extends createZodDto(createOrderSchema) {}
export class UpdateOrderStatusDto extends createZodDto(updateOrderStatusSchema) {}
export class OrderResponseDto extends createZodDto(orderResponseSchema) {}
