import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const reasonEnum = z.enum([
  'DAMAGED',
  'WRONG_ITEM',
  'NOT_AS_DESCRIBED',
  'MISSING_PART',
  'CHANGED_MIND',
  'NOT_RECEIVED',
  'OTHER',
]);
const statusEnum = z.enum([
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'SHIPPING_BACK',
  'RECEIVED',
  'REFUNDED',
  'DISPUTED',
  'CANCELLED',
]);

export const createReturnSchema = z
  .object({
    orderId: z.number().int().positive(),
    items: z
      .array(
        z
          .object({
            snapshotId: z.number().int().positive(),
            quantity: z.number().int().positive(),
          })
          .strict(),
      )
      .min(1)
      .max(50),
    reason: reasonEnum,
    note: z.string().trim().max(1000).optional(),
    /** Ảnh/video bằng chứng: URL đầy đủ (S3) hoặc đường dẫn file đã tải lên máy chủ (/uploads/...) */
    images: z
      .array(
        z
          .string()
          .max(500)
          .refine(
            (v) => /^https?:\/\//.test(v) || v.startsWith('/uploads/'),
            'Tệp bằng chứng không hợp lệ',
          ),
      )
      .max(6)
      .optional(),
  })
  .strict()
  .refine((d) => d.reason !== 'OTHER' || !!d.note?.trim(), {
    path: ['note'],
    message: 'Mô tả lý do khi chọn "Khác"',
  })
  // Hàng lỗi / sai / thiếu phải có ít nhất 1 ảnh hoặc video để shop và sàn xác minh; đổi ý hoặc chưa nhận được hàng thì không bắt buộc.
  .refine(
    (d) =>
      d.reason === 'CHANGED_MIND' ||
      d.reason === 'NOT_RECEIVED' ||
      (d.images?.length ?? 0) > 0,
    {
      path: ['images'],
      message: 'Cần ít nhất 1 ảnh hoặc video chứng minh tình trạng hàng',
    },
  );
export class CreateReturnDto extends createZodDto(createReturnSchema) {}

export const disputeSchema = z
  .object({ note: z.string().trim().min(10).max(1000) })
  .strict();
export class DisputeReturnDto extends createZodDto(disputeSchema) {}

/** UC25: shop khiếu nại yêu cầu trả hàng lên sàn, kèm lý do và ảnh/video bằng chứng (nếu có). */
export const shopDisputeSchema = z
  .object({
    note: z
      .string()
      .trim()
      .min(10, 'Mô tả lý do khiếu nại (ít nhất 10 ký tự)')
      .max(1000),
  })
  .strict();
export class ShopDisputeReturnDto extends createZodDto(shopDisputeSchema) {}

export const approveSchema = z
  .object({ note: z.string().trim().max(300).optional() })
  .strict();
export class ApproveReturnDto extends createZodDto(approveSchema) {}

export const rejectSchema = z
  .object({ reason: z.string().trim().min(5).max(300) })
  .strict();
export class RejectReturnDto extends createZodDto(rejectSchema) {}

/** Đánh dấu đã chuyển tiền hoàn: shop (COD, chuyển khoản tay) hoặc sàn (VNPAY, hoàn qua cổng). */
export const markRefundPaidSchema = z
  .object({
    reference: z
      .string()
      .trim()
      .min(3, 'Nhập mã giao dịch chuyển khoản')
      .max(100),
    note: z.string().trim().max(300).optional(),
  })
  .strict();
export class MarkRefundPaidDto extends createZodDto(markRefundPaidSchema) {}

export const receiveSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            itemId: z.number().int().positive(),
            disposition: z.enum(['RESTOCK', 'DISCARD']),
          })
          .strict(),
      )
      .min(1),
  })
  .strict();
export class ReceiveReturnDto extends createZodDto(receiveSchema) {}

/** Admin (A4 — Codex) phân xử khiếu nại */
export const resolveDisputeSchema = z
  .object({
    decision: z.enum(['APPROVE_RETURN', 'REJECT']),
    note: z.string().trim().min(5).max(1000),
  })
  .strict();
export class ResolveDisputeDto extends createZodDto(resolveDisputeSchema) {}

export const returnListQuerySchema = z.object({
  status: statusEnum.optional(),
});
export class ReturnListQueryDto extends createZodDto(returnListQuerySchema) {}

const itemSchema = z.object({
  id: z.number(),
  returnId: z.number(),
  /** Dòng hàng của đơn được trả */
  orderItemId: z.number(),
  /** = orderItemId (tên cũ, giữ cho form trả hàng) */
  snapshotId: z.number().optional(),
  skuId: z.number().optional(),
  orderItem: z.object({ skuId: z.number() }).optional(),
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
  sellerId: z.number(),
  status: statusEnum,
  reason: reasonEnum,
  note: z.string().nullable(),
  images: z.array(z.string()),
  refundAmount: z.number(),
  returnTrackingCode: z.string().nullable(),
  /** Khiếu nại của shop có tiền tố "Shop khiếu nại: " (xem disputedBy) */
  disputeNote: z.string().nullable(),
  disputedBy: z.enum(['BUYER', 'SHOP']).nullable().optional(),
  disputedFrom: statusEnum.nullable().optional(),
  resolution: z.string().nullable(),
  /** Mã chuyển khoản hoàn tiền; có = đã chuyển xong */
  refundRef: z.string().nullable(),
  refundedAt: z.coerce.string().nullable(),
  /** Hạn xử lý của bước hiện tại (tính từ trạng thái) */
  deadlineAt: z.coerce.string().optional(),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  items: z.array(itemSchema),
  /** Khoản hoàn (dựng từ refundAmount/refundRef) */
  refunds: z
    .array(
      z.object({
        id: z.number(),
        amount: z.number(),
        method: z.string(),
        status: z.string(),
        reference: z.string().nullable(),
        paidAt: z.coerce.string().nullable(),
      }),
    )
    .optional(),
});
export class ReturnDto extends createZodDto(returnSchema) {}

export const eligibilitySchema = z.object({
  orderId: z.number(),
  deliveredAt: z.coerce.string().nullable(),
  deadlineAt: z.coerce.string().nullable(),
  canRequest: z.boolean(),
  /** Báo "chưa nhận được hàng" được không: cả đơn, chưa dòng nào nằm trong yêu cầu trả khác */
  canReportNotReceived: z.boolean(),
  /** Số tiền hoàn khi báo chưa nhận được hàng (gồm phí ship người mua đã trả) */
  notReceivedRefund: z.number(),
  openRequest: z.object({ id: z.number(), status: statusEnum }).nullable(),
  /** Lý do không được gửi yêu cầu mới (đã bị từ chối / sàn đã kết luận) */
  blockedReason: z.string().nullable(),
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

const messageSchema = z.object({
  id: z.number(),
  senderId: z.number(),
  content: z.string(),
  attachment: z
    .object({
      imageUrl: z.string().optional(),
      voucherCode: z.string().optional(),
      productId: z.number().optional(),
    })
    .nullable(),
  createdAt: z.coerce.string(),
});
const tallySchema = z.object({
  total: z.number(),
  rejected: z.number(),
  disputed: z.number(),
  refunded: z.number(),
});
const returnCaseSchema = z.object({
  ret: returnSchema,
  order: z.object({
    id: z.number(),
    status: z.string(),
    createdAt: z.coerce.string(),
    deliveredAt: z.coerce.string().nullable(),
    paymentMethod: z.string(),
    subtotal: z.number(),
    discount: z.number(),
    shippingFee: z.number(),
    total: z.number(),
    shippingName: z.string(),
    shippingPhone: z.string(),
    shippingAddress: z.string(),
    shipment: z
      .object({
        trackingCode: z.string().nullable(),
        status: z.string(),
        provider: z.string(),
        events: z.array(
          z.object({
            status: z.string(),
            note: z.string().nullable(),
            occurredAt: z.coerce.string(),
          }),
        ),
      })
      .nullable(),
  }),
  buyer: z.object({
    id: z.number(),
    name: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    createdAt: z.coerce.string(),
    orders: z.number(),
    returns: tallySchema,
  }),
  shop: z.object({
    id: z.number(),
    name: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    returns: tallySchema,
  }),
  messages: z.array(messageSchema),
  earlierMessages: z.array(messageSchema),
  messagesFrom: z.coerce.string(),
  messagesTo: z.coerce.string().nullable(),
});
export class ReturnCaseDto extends createZodDto(returnCaseSchema) {}

/** Kết quả AI hỗ trợ phân xử khiếu nại (hoặc tín hiệu theo luật khi AI không khả dụng). */
const returnAiReviewSchema = z.object({
  source: z.enum(['AI', 'RULES']),
  model: z.string(),
  suggestion: z.enum(['APPROVE_RETURN', 'REJECT', 'UNCLEAR']),
  summary: z.string(),
  conflicts: z.array(z.string()),
  reasons: z.array(z.string()),
  checks: z.array(z.string()),
  signals: z.array(
    z.object({
      key: z.string(),
      leaning: z.enum(['BUYER', 'SHOP', 'NEUTRAL']),
      text: z.string(),
    }),
  ),
  generatedAt: z.coerce.string(),
});
export class ReturnAiReviewDto extends createZodDto(returnAiReviewSchema) {}

const returnChatSchema = z.object({
  conversationId: z.number(),
  returnId: z.number(),
  orderId: z.number(),
});
export class ReturnChatDto extends createZodDto(returnChatSchema) {}
