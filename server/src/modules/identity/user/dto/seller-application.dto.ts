import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const applicationStatus = z.enum(['PENDING', 'APPROVED', 'REJECTED']);

export const sellerApplicationQuerySchema = z.object({
  status: applicationStatus.optional().default('PENDING'),
});
export class SellerApplicationQueryDto extends createZodDto(
  sellerApplicationQuerySchema,
) {}

export const approveSellerApplicationSchema = z
  .object({ note: z.string().trim().max(300).optional() })
  .strict();
export class ApproveSellerApplicationDto extends createZodDto(
  approveSellerApplicationSchema,
) {}

export const rejectSellerApplicationSchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(5, 'Nhập lý do từ chối (ít nhất 5 ký tự)')
      .max(300),
  })
  .strict();
export class RejectSellerApplicationDto extends createZodDto(
  rejectSellerApplicationSchema,
) {}

export const sellerApplicationSchema = z.object({
  id: z.number(),
  email: z.string(),
  name: z.string(),
  phoneNumber: z.string(),
  shopName: z.string().nullable(),
  address: z.string().nullable(),
  /** CCCD chỉ hiện 4 số cuối */
  citizenIdMasked: z.string().nullable(),
  status: applicationStatus,
  note: z.string().nullable(),
  appliedAt: z.coerce.string().nullable(),
  reviewedAt: z.coerce.string().nullable(),
  /** Có tài khoản khác dùng cùng số điện thoại (dấu hiệu cần kiểm tra kỹ) */
  duplicatePhone: z.boolean(),
});
export class SellerApplicationDto extends createZodDto(
  sellerApplicationSchema,
) {}

export const sellerApplicationListSchema = z.object({
  data: z.array(sellerApplicationSchema),
  counts: z.object({
    PENDING: z.number(),
    APPROVED: z.number(),
    REJECTED: z.number(),
  }),
});
export class SellerApplicationListDto extends createZodDto(
  sellerApplicationListSchema,
) {}
