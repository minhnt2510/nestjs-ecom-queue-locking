import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createOrderSchema = z
  .object({
    cartItemIds: z.array(z.number().int().positive()).min(1).optional(),
  })
  .strict();

const orderSnapshotSchema = z.object({
  id: z.number(),
  productName: z.string(),
  price: z.number(),
  images: z.any(),
  skuValue: z.string(),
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
});

export class CreateOrderDto extends createZodDto(createOrderSchema) {}
export class OrderResponseDto extends createZodDto(orderResponseSchema) {}
