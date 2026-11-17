import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const createVnpayPaymentSchema = z
  .object({
    cartItemIds: z.array(z.number().int().positive()).min(1),
    voucherCode: z
      .string()
      .regex(/^[A-Z0-9]{4,20}$/)
      .optional(),
    /** GĐ2: mỗi shop tối đa 1 voucher giảm giá + 1 voucher freeship. */
    voucherCodes: z
      .array(
        z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9]{4,20}$/),
      )
      .max(20)
      .optional(),
    /** GĐ2: tổng tiền client đang hiển thị; khác thì 409. */
    expectedTotal: z.number().int().min(0).optional(),
    shippingName: z.string().trim().min(1).max(100),
    shippingPhone: z.string().trim().min(8).max(20),
    shippingAddress: z.string().trim().min(5).max(500),
    /** GĐ3: tỉnh/thành nhận hàng (bắt buộc) để tính phí ship. */
    shippingProvinceCode: z.string().trim().min(2).max(40).optional(),
  })
  .strict();

const reviewRefundSchema = z
  .object({
    note: z.string().trim().min(1).max(500),
  })
  .strict();

const paymentItemSchema = z.object({
  id: z.number(),
  productName: z.string(),
  price: z.number(),
  discountAmount: z.number(),
  images: z.any(),
  skuValue: z.string(),
  quantity: z.number(),
});

const paymentResponseSchema = z.object({
  id: z.number(),
  status: z.string(),
  amount: z.number(),
  expiresAt: z.coerce.string(),
  checkoutUrl: z.string().nullable(),
  qrDataUrl: z.string().nullable(),
  transferContent: z.string().nullable(),
  receivingAccountNo: z.string().nullable(),
  receivingAccountName: z.string().nullable(),
  receivingBankBin: z.string().nullable(),
  orderId: z.number().nullable(),
  orderIds: z.array(z.number()).optional(),
  failureReason: z.string().nullable(),
  items: z.array(paymentItemSchema),
});

export class CreateVnpayPaymentDto extends createZodDto(
  createVnpayPaymentSchema,
) {}
export class ReviewRefundDto extends createZodDto(reviewRefundSchema) {}
export class PaymentResponseDto extends createZodDto(paymentResponseSchema) {}
