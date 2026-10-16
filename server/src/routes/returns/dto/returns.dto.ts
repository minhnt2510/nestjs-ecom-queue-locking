import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const reasonEnum = z.enum(['DAMAGED', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'MISSING_PART', 'CHANGED_MIND', 'OTHER']);
const statusEnum = z.enum(['REQUESTED', 'APPROVED', 'REJECTED', 'SHIPPING_BACK', 'RECEIVED', 'REFUNDED', 'DISPUTED', 'CANCELLED']);

export const createReturnSchema = z
  .object({
    orderId: z.number().int().positive(),
    items: z.array(z.object({ snapshotId: z.number().int().positive(), quantity: z.number().int().positive() }).strict()).min(1).max(50),
    reason: reasonEnum,
    note: z.string().trim().max(1000).optional(),
    images: z.array(z.string().url()).max(6).optional(),
  })
  .strict()
  .refine((d) => d.reason !== 'OTHER' || !!d.note?.trim(), { path: ['note'], message: 'Mô tả lý do khi chọn "Khác"' });
export class CreateReturnDto extends createZodDto(createReturnSchema) {}

export const disputeSchema = z.object({ note: z.string().trim().min(10).max(1000) }).strict();
export class DisputeReturnDto extends createZodDto(disputeSchema) {}

export const approveSchema = z.object({ note: z.string().trim().max(300).optional() }).strict();
export class ApproveReturnDto extends createZodDto(approveSchema) {}

export const rejectSchema = z.object({ reason: z.string().trim().min(5).max(300) }).strict();
export class RejectReturnDto extends createZodDto(rejectSchema) {}

export const receiveSchema = z
  .object({ items: z.array(z.object({ itemId: z.number().int().positive(), disposition: z.enum(['RESTOCK', 'DISCARD']) }).strict()).min(1) })
  .strict();
export class ReceiveReturnDto extends createZodDto(receiveSchema) {}

/** Admin (A4 — Codex) phân xử khiếu nại */
export const resolveDisputeSchema = z.object({ decision: z.enum(['APPROVE_RETURN', 'REJECT']), note: z.string().trim().min(5).max(1000) }).strict();
export class ResolveDisputeDto extends createZodDto(resolveDisputeSchema) {}

export const returnListQuerySchema = z.object({ status: statusEnum.optional() });
export class ReturnListQueryDto extends createZodDto(returnListQuerySchema) {}

const itemSchema = z.object({
  id: z.number(),
  snapshotId: z.number(),
  skuId: z.number(),
  quantity: z.number(),
  refund: z.number(),
  disposition: z.enum(['PENDING', 'RESTOCK', 'DISCARD']),
  productName: z.string().optional(),
  skuValue: z.string().optional(),
  unitPrice: z.number().optional(),
  image: z.string().nullable().optional(),
});

export const returnSchema = z.object({
  id: z.number(),
  orderId: z.number(),
  buyerId: z.number(),
  shopId: z.number(),
  status: statusEnum,
  reason: reasonEnum,
  note: z.string().nullable(),
  images: z.array(z.string()),
  refundAmount: z.number(),
  sellerNote: z.string().nullable(),
  returnTrackingCode: z.string().nullable(),
  disputeNote: z.string().nullable(),
  resolution: z.string().nullable(),
  deadlineAt: z.coerce.string(),
  approvedAt: z.coerce.string().nullable(),
  receivedAt: z.coerce.string().nullable(),
  refundedAt: z.coerce.string().nullable(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  items: z.array(itemSchema),
  refunds: z.array(z.object({ id: z.number(), amount: z.number(), method: z.string(), status: z.string(), createdAt: z.coerce.string() })),
});
export class ReturnDto extends createZodDto(returnSchema) {}

export const eligibilitySchema = z.object({
  orderId: z.number(),
  deliveredAt: z.coerce.string().nullable(),
  deadlineAt: z.coerce.string().nullable(),
  canRequest: z.boolean(),
  openRequest: z.object({ id: z.number(), status: statusEnum }).nullable(),
  lines: z.array(
    z.object({
      snapshotId: z.number(),
      skuId: z.number(),
      productName: z.string(),
      skuValue: z.string(),
      price: z.number(),
      quantity: z.number(),
      returnable: z.number(),
    }),
  ),
});
export class ReturnEligibilityDto extends createZodDto(eligibilitySchema) {}
