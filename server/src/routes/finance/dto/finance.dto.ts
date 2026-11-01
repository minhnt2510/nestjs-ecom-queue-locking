import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

// Bỏ trống thông tin ngân hàng thì dùng tài khoản nhận tiền shop đã lưu.
const createWithdrawalSchema = z
  .object({
    amount: z.number().int('Số tiền rút phải là số nguyên đồng').positive(),
    bankName: z.string().max(100).optional(),
    bankAccount: z.string().max(50).optional(),
    bankHolder: z.string().max(100).optional(),
  })
  .strict();

const payoutAccountSchema = z
  .object({
    bankName: z.string().trim().min(2, 'Nhập tên ngân hàng').max(100),
    accountNumber: z.string().trim().max(30),
    accountHolder: z.string().trim().min(2, 'Nhập tên chủ tài khoản').max(100),
  })
  .strict();

const payoutAccountResponseSchema = z.object({
  account: z
    .object({
      bankName: z.string(),
      accountNumber: z.string(),
      accountHolder: z.string(),
      updatedAt: z.coerce.string(),
    })
    .nullable(),
});

const markPayoutSchema = z
  .object({
    result: z.enum(['PAID', 'FAILED']),
    bankReference: z.string().trim().max(100).optional(),
    reason: z.string().trim().max(200).optional(),
  })
  .strict()
  .refine((v) => v.result !== 'FAILED' || !!v.reason, { message: 'Nhập lý do chuyển tiền lỗi', path: ['reason'] });

const createPayoutBatchSchema = z
  .object({
    /** Bỏ trống: gom mọi lệnh đã duyệt chưa vào đợt chi nào */
    withdrawalIds: z.array(z.number().int().positive()).max(200).optional(),
    note: z.string().trim().max(200).optional(),
  })
  .strict();

const completePayoutBatchSchema = z
  .object({
    /** Mã giao dịch chung của lần chuyển khoản hàng loạt (ghi cho các lệnh chưa có mã riêng) */
    bankReference: z.string().trim().max(100).optional(),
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
  payoutBatchId: z.number().nullable().optional(),
  bankReference: z.string().nullable().optional(),
  paidAt: z.coerce.string().nullable().optional(),
  failureReason: z.string().nullable().optional(),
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

const payoutBatchResponseSchema = z.object({
  id: z.number(),
  status: z.string(),
  totalAmount: z.number(),
  itemCount: z.number(),
  paidCount: z.number(),
  failedCount: z.number(),
  note: z.string().nullable(),
  createdById: z.number(),
  createdAt: z.coerce.string(),
  completedAt: z.coerce.string().nullable(),
});

const payoutBatchListResponseSchema = z.object({
  data: z.array(payoutBatchResponseSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const payoutBatchDetailResponseSchema = payoutBatchResponseSchema.extend({
  items: z.array(withdrawalManageResponseSchema),
});

const payoutBatchExportResponseSchema = z.object({
  filename: z.string(),
  csv: z.string(),
  rows: z.number(),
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
  /** Lệnh rút đã duyệt (đã trừ ví) đang chờ sàn chuyển tiền */
  payingWithdrawal: z.number(),
  /** Số tiền rút tối thiểu cho một lệnh */
  minWithdrawal: z.number(),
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
export class PayoutAccountDto extends createZodDto(payoutAccountSchema) {}
export class PayoutAccountResponseDto extends createZodDto(payoutAccountResponseSchema) {}
export class MarkPayoutDto extends createZodDto(markPayoutSchema) {}
export class CreatePayoutBatchDto extends createZodDto(createPayoutBatchSchema) {}
export class CompletePayoutBatchDto extends createZodDto(completePayoutBatchSchema) {}
export class PayoutBatchListResponseDto extends createZodDto(payoutBatchListResponseSchema) {}
export class PayoutBatchDetailResponseDto extends createZodDto(payoutBatchDetailResponseSchema) {}
export class PayoutBatchExportResponseDto extends createZodDto(payoutBatchExportResponseSchema) {}
export class WithdrawalManageResponseDto extends createZodDto(withdrawalManageResponseSchema) {}
export class FinanceSummaryResponseDto extends createZodDto(financeSummaryResponseSchema) {}
export class TransactionListResponseDto extends createZodDto(transactionListResponseSchema) {}
