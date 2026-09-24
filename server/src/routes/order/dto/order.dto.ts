import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createOrderSchema = z
  .object({
    cartItemIds: z.array(z.number().int().positive()).min(1).optional(),
    voucherCode: z.string().regex(/^[A-Z0-9]{4,20}$/).optional(),
    shippingName: z.string().trim().min(1).max(100).optional(),
    shippingPhone: z.string().trim().min(8).max(20).optional(),
    shippingAddress: z.string().trim().min(5).max(500).optional(),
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
    reason: z.string().trim().max(500).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

const sellerUpdateOrderSchema = z
  .object({
    sellerNote: z.string().trim().max(1000).nullable(),
  })
  .strict();

const orderSnapshotSchema = z.object({
  id: z.number(),
  productName: z.string(),
  price: z.number(),
  discountAmount: z.number(),
  images: z.any(),
  skuValue: z.string(),
  quantity: z.number(),
  skuId: z.number(),
  orderId: z.number(),
  createdAt: z.coerce.string(),
});

const orderHistorySchema = z.object({
  id: z.number(),
  orderId: z.number(),
  oldStatus: z.string(),
  newStatus: z.string(),
  actorType: z.string(),
  actorId: z.number().nullable(),
  reason: z.string().nullable(),
  note: z.string().nullable(),
  createdAt: z.coerce.string(),
});

const orderResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  status: z.string(),
  paymentMethod: z.enum(['COD', 'VIETQR', 'VNPAY']).optional(),
  voucherCode: z.string().nullable().optional(),
  shippingName: z.string().nullable().optional(),
  shippingPhone: z.string().nullable().optional(),
  shippingAddress: z.string().nullable().optional(),
  sellerNote: z.string().nullable().optional(),
  createdById: z.number().nullable(),
  updatedById: z.number().nullable(),
  deletedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  snapshots: z.array(orderSnapshotSchema),
  history: z.array(orderHistorySchema).optional(),
  createdBy: z
    .object({
      id: z.number(),
      shopName: z.string().nullable(),
      avatar: z.string().nullable(),
      shopSetting: z
        .object({
          logo: z.string().nullable().optional(),
          vacationMode: z.boolean().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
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
export class SellerUpdateOrderDto extends createZodDto(sellerUpdateOrderSchema) {}
export class OrderResponseDto extends createZodDto(orderResponseSchema) {}
