import { createZodDto } from 'nestjs-zod/dto';
import { z } from 'zod';

// --- Query ---
export const notificationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
  type: z
    .enum(['ORDER', 'WALLET', 'REVIEW', 'PROMOTION', 'PRODUCT', 'SYSTEM'])
    .optional(),
});
export class NotificationQueryDto extends createZodDto(
  notificationQuerySchema,
) {}

// --- Response ---
export const notificationResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  type: z.enum(['ORDER', 'WALLET', 'REVIEW', 'PROMOTION', 'PRODUCT', 'SYSTEM']),
  title: z.string(),
  message: z.string(),
  referenceId: z.number().nullable(),
  referenceType: z.string().nullable(),
  isRead: z.boolean(),
  createdAt: z.coerce.date(),
});
export class NotificationResponseDto extends createZodDto(
  notificationResponseSchema,
) {}

export const notificationListResponseSchema = z.object({
  data: notificationResponseSchema.array(),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});
export class NotificationListResponseDto extends createZodDto(
  notificationListResponseSchema,
) {}

export const unreadCountResponseSchema = z.object({
  count: z.number(),
});
export class UnreadCountResponseDto extends createZodDto(
  unreadCountResponseSchema,
) {}

export const broadcastNotificationSchema = z.object({
  role: z.enum(['ALL', 'SELLER', 'USER']).default('ALL'),
  title: z.string().trim().min(1).max(255),
  message: z.string().trim().min(1).max(2000),
});
export class BroadcastNotificationDto extends createZodDto(
  broadcastNotificationSchema,
) {}
