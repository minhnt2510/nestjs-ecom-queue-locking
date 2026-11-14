import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { SEGMENTS } from '../customers.core.js';

const segmentEnum = z.enum(SEGMENTS);

export const customerQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  segment: segmentEnum.optional(),
  sort: z.enum(['spent', 'orders', 'lastOrder']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export class CustomerQueryDto extends createZodDto(customerQuerySchema) {}

const customerSchema = z.object({
  userId: z.number(),
  name: z.string(),
  email: z.string(),
  avatar: z.string().nullable(),
  orders: z.number(),
  spent: z.number(),
  firstOrderAt: z.coerce.string().nullable(),
  lastOrderAt: z.coerce.string().nullable(),
  following: z.boolean(),
  segments: z.array(segmentEnum),
});

export const customerListSchema = z.object({
  items: z.array(customerSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  segments: z.array(z.object({ key: segmentEnum, label: z.string(), count: z.number() })),
});
export class CustomerListDto extends createZodDto(customerListSchema) {}

export const customerProfileSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  avatar: z.string().nullable(),
  createdAt: z.coerce.string(),
  orders: z.number(),
  spent: z.number(),
  firstOrderAt: z.coerce.string().nullable(),
  lastOrderAt: z.coerce.string().nullable(),
  following: z.boolean(),
  cancelledOrders: z.number(),
  returnedOrders: z.number(),
  segments: z.array(z.object({ key: segmentEnum, label: z.string() })),
  recentOrders: z.array(z.object({ id: z.number(), status: z.string(), totalAmount: z.number(), createdAt: z.coerce.string(), items: z.number() })),
});
export class CustomerProfileDto extends createZodDto(customerProfileSchema) {}

export const createBroadcastSchema = z
  .object({
    segment: segmentEnum,
    kind: z.enum(['NOTICE', 'VOUCHER']),
    promotionId: z.number().int().positive().optional(),
    title: z.string().trim().min(3).max(120),
    message: z.string().trim().min(5).max(500),
  })
  .strict()
  .refine((d) => d.kind !== 'VOUCHER' || !!d.promotionId, { path: ['promotionId'], message: 'Chọn voucher để gửi' });
export class CreateBroadcastDto extends createZodDto(createBroadcastSchema) {}

export const broadcastSchema = z.object({
  id: z.number(),
  segment: z.string(),
  kind: z.enum(['NOTICE', 'VOUCHER']),
  promotionId: z.number().nullable(),
  title: z.string(),
  message: z.string(),
  status: z.enum(['QUEUED', 'SENDING', 'DONE', 'FAILED']),
  recipientCount: z.number(),
  sentCount: z.number(),
  skippedCount: z.number(),
  lastError: z.string().nullable(),
  createdAt: z.coerce.string(),
  finishedAt: z.coerce.string().nullable(),
});
export class BroadcastDto extends createZodDto(broadcastSchema) {}
