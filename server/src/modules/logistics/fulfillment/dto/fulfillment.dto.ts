import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const orderIds = z
  .array(z.number().int().positive())
  .min(1)
  .max(100)
  .refine((ids) => new Set(ids).size === ids.length, 'Mã đơn bị lặp');

/** GĐ4.1: thao tác hàng loạt; mỗi đơn chạy riêng, đơn lỗi không chặn đơn khác. */
const bulkActionSchema = z
  .object({
    action: z.enum(['CONFIRM', 'CREATE_SHIPMENT', 'CANCEL']),
    orderIds,
    reason: z.string().trim().min(1).max(300).optional(),
  })
  .strict()
  .refine((d) => d.action !== 'CANCEL' || !!d.reason, {
    path: ['reason'],
    message: 'Hủy đơn cần lý do',
  });

const bulkResultSchema = z.object({
  action: z.enum(['CONFIRM', 'CREATE_SHIPMENT', 'CANCEL']),
  succeeded: z.number(),
  failed: z.number(),
  results: z.array(
    z.object({
      orderId: z.number(),
      ok: z.boolean(),
      status: z.string().nullable(),
      error: z.string().nullable(),
    }),
  ),
});

/** GĐ4.2–4.3: dữ liệu in nhãn và danh sách soạn hàng cho các đơn đã chọn. */
const printRequestSchema = z.object({ orderIds }).strict();

const printOrderSchema = z.object({
  id: z.number(),
  /** Người gửi: shop và địa chỉ lấy hàng */
  sender: z.object({
    shopName: z.string(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
    provinceCode: z.string().nullable(),
  }),
  subtotal: z.number(),
  shippingFee: z.number(),
  /** Mã xác minh in trong QR (HMAC của máy chủ) */
  verifyCode: z.string(),
  status: z.string(),
  createdAt: z.coerce.string(),
  paymentMethod: z.string(),
  totalAmount: z.number(),
  shippingName: z.string().nullable(),
  shippingPhone: z.string().nullable(),
  shippingAddress: z.string().nullable(),
  shippingProvinceCode: z.string().nullable(),
  shipment: z
    .object({
      trackingCode: z.string().nullable(),
      status: z.string(),
      codAmount: z.number(),
      weightGram: z.number(),
      fromProvinceCode: z.string().nullable(),
      toProvinceCode: z.string().nullable(),
    })
    .nullable(),
  items: z.array(
    z.object({
      skuId: z.number(),
      productName: z.string(),
      skuValue: z.string(),
      quantity: z.number(),
      price: z.number(),
      sellerSku: z.string().nullable(),
    }),
  ),
});

const printResponseSchema = z.object({
  orders: z.array(printOrderSchema),
  pickList: z.array(
    z.object({
      skuId: z.number(),
      productName: z.string(),
      skuValue: z.string(),
      quantity: z.number(),
      orderIds: z.array(z.number()),
    }),
  ),
  missing: z.array(z.number()),
});

const metricsQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(90).default(30),
});

const metricsResponseSchema = z.object({
  days: z.number(),
  totalOrders: z.number(),
  shopCancelled: z.number(),
  shopCancelRate: z.number(),
  handedOver: z.number(),
  lateOrders: z.number(),
  lateRate: z.number(),
  avgProcessingHours: z.number().nullable(),
  sla: z.object({ confirmHours: z.number(), handoverHours: z.number() }),
});

export class BulkOrderActionDto extends createZodDto(bulkActionSchema) {}
export class BulkOrderResultDto extends createZodDto(bulkResultSchema) {}
export class PrintOrdersDto extends createZodDto(printRequestSchema) {}
export class PrintOrdersResponseDto extends createZodDto(printResponseSchema) {}
export class OperationMetricsQueryDto extends createZodDto(
  metricsQuerySchema,
) {}
export class OperationMetricsDto extends createZodDto(metricsResponseSchema) {}
