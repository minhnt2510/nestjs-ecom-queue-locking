import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { BUYER_CANCEL_REASON_CODES } from '../../../../domain/orders/cancel-reasons.js';

const createOrderSchema = z
  .object({
    cartItemIds: z.array(z.number().int().positive()).min(1).optional(),
    /** Bản cũ: một mã. Dùng `voucherCodes` cho nhiều shop / voucher + freeship. */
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
    /** GĐ2: tổng tiền client đang hiển thị; khác tổng tính lại thì trả 409 "giá đã thay đổi". */
    expectedTotal: z.number().int().min(0).optional(),
    shippingName: z.string().trim().min(1).max(100).optional(),
    shippingPhone: z.string().trim().min(8).max(20).optional(),
    shippingAddress: z.string().trim().min(5).max(500).optional(),
    /** GĐ3: mã tỉnh/thành nhận (GET /areas), bắt buộc để tính phí ship. */
    shippingProvinceCode: z.string().trim().max(40).optional(),
    /** Khóa chống đặt lặp do client sinh mỗi lần mở checkout (GĐ1.13). */
    requestKey: z.string().trim().min(8).max(100).optional(),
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
      'DELIVERY_FAILED',
      'CANCELLED',
    ]),
    reason: z.string().trim().max(500).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine(({ status, reason }, ctx) => {
    // Hủy hoặc trả hàng phải có lý do để đối soát và chấm rủi ro (Đ1.6).
    if ((status === 'CANCELLED' || status === 'RETURNED') && !reason) {
      ctx.addIssue({
        code: 'custom',
        path: ['reason'],
        message: 'Vui lòng nhập lý do khi hủy hoặc trả hàng',
      });
    }
  });

const orderStatusEnum = z.enum([
  'PENDING_CONFIRMATION',
  'PENDING_PICKUP',
  'PENDING_DELIVERY',
  'DELIVERED',
  'RETURNED',
  'CANCELLED',
  'DELIVERY_FAILED',
]);

const manageOrderQuerySchema = z.object({
  status: orderStatusEnum.optional(),
  /** Admin: lọc theo shop (id seller). Seller: bỏ qua. */
  shopId: z.coerce.number().int().positive().optional(),
  paymentMethod: z.enum(['COD', 'VNPAY', 'VIETQR']).optional(),
  q: z.string().trim().max(100).optional(),
  /** Ngày bắt đầu/kết thúc (YYYY-MM-DD, giờ Việt Nam), tính trọn ngày. */
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

/** Dòng hàng của đơn (OrderItem: giá, tên, ảnh chụp lại lúc đặt). */
const orderItemSchema = z.object({
  id: z.number(),
  orderId: z.number(),
  skuId: z.number(),
  productName: z.string(),
  skuValue: z.string(),
  image: z.string().nullable(),
  price: z.number(),
  quantity: z.number(),
  lineTotal: z.number(),
  sku: z.object({ productId: z.number() }).optional(),
});

const orderHistorySchema = z.object({
  id: z.number(),
  orderId: z.number(),
  status: z.string(),
  actor: z.enum(['BUYER', 'SELLER', 'ADMIN', 'SYSTEM', 'COURIER']),
  note: z.string().nullable(),
  createdAt: z.coerce.string(),
});

const shipmentEventSchema = z.object({
  id: z.number(),
  status: z.string(),
  note: z.string().nullable(),
  occurredAt: z.coerce.string(),
  eventKey: z.string(),
});

const orderResponseSchema = z.object({
  id: z.number(),
  userId: z.number(),
  sellerId: z.number(),
  status: z.string(),
  paymentMethod: z.enum(['COD', 'VIETQR', 'VNPAY']),
  paymentIntentId: z.number().nullable(),
  shippingName: z.string(),
  shippingPhone: z.string(),
  shippingAddress: z.string(),
  shippingProvinceCode: z.string().nullable(),
  // Tiền: total = subtotal - discount + shippingFee (shippingFee đã trừ giảm phí ship)
  subtotal: z.number(),
  discount: z.number(),
  shippingFee: z.number(),
  total: z.number(),
  // Vận chuyển (gộp vào đơn)
  carrier: z.enum(['SELF', 'SIM']).nullable(),
  trackingCode: z.string().nullable(),
  shipmentStatus: z
    .enum([
      'CREATED',
      'PICKING',
      'IN_TRANSIT',
      'DELIVERED',
      'FAILED',
      'RETURNED',
      'CANCELLED',
    ])
    .nullable(),
  shipmentEvents: z.array(shipmentEventSchema),
  createdAt: z.coerce.string(),
  updatedAt: z.coerce.string(),
  items: z.array(orderItemSchema),
  history: z.array(orderHistorySchema).optional(),
  seller: z
    .object({
      id: z.number(),
      name: z.string(),
      avatar: z.string().nullable(),
      shop: z
        .object({
          name: z.string(),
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
export class UpdateOrderStatusDto extends createZodDto(
  updateOrderStatusSchema,
) {}
export class OrderResponseDto extends createZodDto(orderResponseSchema) {}

const createOrderResponseSchema = z.object({
  orders: z.array(orderResponseSchema),
});

/** GĐ4.4: hạn xử lý đang áp cho đơn (chờ xác nhận / chờ lấy hàng). */
const orderSlaSchema = z
  .object({
    kind: z.enum(['CONFIRM', 'HANDOVER']),
    deadline: z.coerce.string(),
    state: z.enum(['OK', 'SOON', 'OVERDUE']),
  })
  .nullable();

const manageOrderListResponseSchema = z.object({
  items: z.array(orderResponseSchema.extend({ sla: orderSlaSchema })),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
  countsByStatus: z.record(orderStatusEnum, z.number()),
});

export class CreateOrderResponseDto extends createZodDto(
  createOrderResponseSchema,
) {}
export class ManageOrderQueryDto extends createZodDto(manageOrderQuerySchema) {}
export class ManageOrderListResponseDto extends createZodDto(
  manageOrderListResponseSchema,
) {}

/** Người mua hủy đơn: chọn lý do trong danh sách; "Khác" phải ghi rõ. */
export const buyerCancelOrderSchema = z
  .object({
    reasonCode: z.enum(BUYER_CANCEL_REASON_CODES),
    note: z.string().trim().max(300).optional(),
  })
  .strict()
  .refine(
    (d) => d.reasonCode !== 'OTHER' || (d.note?.trim().length ?? 0) >= 5,
    { path: ['note'], message: 'Ghi rõ lý do (tối thiểu 5 ký tự)' },
  );
export class BuyerCancelOrderDto extends createZodDto(buyerCancelOrderSchema) {}
