import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const auditAction = z.enum(['ORDER_STATUS_CHANGED', 'STOCK_ADJUSTED', 'SKU_PRICE_CHANGED']);

const auditQuerySchema = z
  .object({
    action: auditAction.optional(),
    entityType: z.enum(['ORDER', 'SKU']).optional(),
    entityId: z.coerce.number().int().positive().optional(),
    /** Ngày theo giờ Việt Nam (YYYY-MM-DD), tính trọn ngày. */
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(20),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, { path: ['to'], message: 'Ngày kết thúc phải sau ngày bắt đầu' });

const auditItemSchema = z.object({
  id: z.number(),
  action: z.string(),
  entityType: z.string(),
  entityId: z.number(),
  /** Nhãn hiển thị: "Đơn #12" hoặc "Tên sản phẩm · Phân loại (mã SKU)". */
  entityLabel: z.string(),
  productId: z.number().nullable(),
  before: z.any(),
  after: z.any(),
  note: z.string().nullable(),
  actor: z
    .object({ id: z.number(), name: z.string(), email: z.string(), role: z.string().nullable() })
    .nullable(),
  createdAt: z.string(),
});

const auditListSchema = z.object({
  items: z.array(auditItemSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export class AuditLogQueryDto extends createZodDto(auditQuerySchema) {}
export class AuditLogListResponseDto extends createZodDto(auditListSchema) {}
