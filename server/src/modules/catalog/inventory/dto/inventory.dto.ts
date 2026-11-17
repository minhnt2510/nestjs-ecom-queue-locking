import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const inventoryQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  lowOnly: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const historyQuerySchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20),
});

const adjustStockSchema = z
  .object({
    /** SET: đặt tồn về `quantity`; DELTA: cộng/trừ `quantity`. */
    mode: z.enum(['SET', 'DELTA']),
    quantity: z.number().int().min(-1_000_000).max(1_000_000),
    /** Tồn seller đang thấy; khác tồn hiện tại thì từ chối (409) để không ghi đè đơn vừa bán. */
    expectedStock: z.number().int().min(0),
    reason: z.string().trim().min(3).max(300),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (v.mode === 'SET' && v.quantity < 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: 'Tồn kho không được âm',
      });
    }
    if (v.mode === 'DELTA' && v.quantity === 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['quantity'],
        message: 'Số lượng thay đổi phải khác 0',
      });
    }
  });

const inventoryItemSchema = z.object({
  skuId: z.number(),
  productId: z.number(),
  productName: z.string(),
  value: z.string(),
  sellerSku: z.string().nullable(),
  barcode: z.string().nullable(),
  price: z.number(),
  images: z.any(),
  /** Có thể bán ngay (= SKU.stock). */
  available: z.number(),
  /** Đang giữ cho giao dịch VNPAY chưa hết hạn. */
  reserved: z.number(),
  /** Tồn thực trong kho = có thể bán + đang giữ. */
  onHand: z.number(),
  lowStockThreshold: z.number(),
  low: z.boolean(),
});

const inventoryListSchema = z.object({
  items: z.array(inventoryItemSchema),
  total: z.number(),
  lowCount: z.number(),
  page: z.number(),
  limit: z.number(),
});

const movementSchema = z.object({
  id: z.number(),
  skuId: z.number(),
  type: z.enum([
    'INITIAL',
    'IMPORT',
    'ADJUST',
    'SALE',
    'RESERVE',
    'RELEASE',
    'CANCEL_RESTOCK',
    'RETURN_RESTOCK',
  ]),
  quantity: z.number(),
  stockAfter: z.number(),
  reason: z.string().nullable(),
  referenceType: z.string().nullable(),
  referenceId: z.number().nullable(),
  actorId: z.number().nullable(),
  createdAt: z.coerce.string(),
});

const movementListSchema = z.object({
  items: z.array(movementSchema),
  total: z.number(),
  page: z.number(),
  limit: z.number(),
});

const adjustResultSchema = z.object({ skuId: z.number(), stock: z.number() });

export class InventoryQueryDto extends createZodDto(inventoryQuerySchema) {}
export class InventoryHistoryQueryDto extends createZodDto(
  historyQuerySchema,
) {}
export class AdjustStockDto extends createZodDto(adjustStockSchema) {}
export class InventoryListResponseDto extends createZodDto(
  inventoryListSchema,
) {}
export class InventoryMovementListResponseDto extends createZodDto(
  movementListSchema,
) {}
export class AdjustStockResponseDto extends createZodDto(adjustResultSchema) {}
