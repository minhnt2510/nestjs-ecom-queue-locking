import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createWithdrawalSchema = z
  .object({
    amount: z.number().int('Số tiền rút phải là số nguyên đồng').positive(),
    bankName: z.string().max(100),
    bankAccount: z.string().max(50),
    bankHolder: z.string().max(100),
  })
  .strict();

const reviewWithdrawalSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED']),
    note: z.string().max(200).optional(),
  })
  .strict();

const withdrawalResponseSchema = z.object({
  id: z.number(),
  sellerId: z.number(),
  amount: z.number(),
  bankName: z.string(),
  bankAccount: z.string(),
  bankHolder: z.string(),
  status: z.string(),
  reviewedById: z.number().nullable().optional(),
  reviewedAt: z.coerce.string().nullable().optional(),
  note: z.string().nullable().optional(),
  createdAt: z.coerce.string(),
});

const withdrawalListResponseSchema = z.object({
  data: z.array(withdrawalResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const withdrawalManageResponseSchema = withdrawalResponseSchema.extend({
  seller: z.object({
    id: z.number(),
    name: z.string(),
    shopName: z.string().nullable(),
  }),
});

const withdrawalManageListResponseSchema = z.object({
  data: z.array(withdrawalManageResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const financeSummaryResponseSchema = z.object({
  balance: z.number(),
  /** Tổng các yêu cầu rút đang chờ duyệt (đã giữ lại, chưa trừ khỏi balance). */
  pendingWithdrawal: z.number(),
  /** Số dư còn được phép yêu cầu rút = balance − pendingWithdrawal. */
  available: z.number(),
  /** Doanh thu đơn còn trong hạn đổi trả / đang trả hàng: tạm giữ, chưa được rút (tự mở khoá khi hết hạn). */
  held: z.number(),
  heldOrders: z.number(),
  nextReleaseAt: z.string().nullable(),
  totalRevenue: z.number(),
  totalWithdrawn: z.number(),
});

const transactionResponseSchema = z.object({
  id: z.number(),
  type: z.string(),
  amount: z.number(),
  balanceAfter: z.number(),
  referenceType: z.string().nullable().optional(),
  referenceId: z.number().nullable().optional(),
  note: z.string().nullable().optional(),
  createdAt: z.coerce.string(),
});

const transactionListResponseSchema = z.object({
  data: z.array(transactionResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

export class CreateWithdrawalDto extends createZodDto(createWithdrawalSchema) {}
export class ReviewWithdrawalDto extends createZodDto(reviewWithdrawalSchema) {}
export class WithdrawalResponseDto extends createZodDto(withdrawalResponseSchema) {}
export class WithdrawalListResponseDto extends createZodDto(withdrawalListResponseSchema) {}
export class WithdrawalManageListResponseDto extends createZodDto(withdrawalManageListResponseSchema) {}
export class FinanceSummaryResponseDto extends createZodDto(financeSummaryResponseSchema) {}
export class TransactionListResponseDto extends createZodDto(transactionListResponseSchema) {}
