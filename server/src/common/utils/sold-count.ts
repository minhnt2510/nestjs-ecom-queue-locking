import type { PrismaService } from '../../core/prisma/prisma.service.js';

/**
 * "Đã bán" thật: số lượng trong các đơn ĐÃ GIAO trừ số lượng đã được hoàn trả (yêu cầu trả hàng REFUNDED).
 * Đơn hủy, đang giao, giao thất bại không tính.
 */
export async function soldByProduct(
  prisma: PrismaService,
  productIds: number[],
): Promise<Map<number, number>> {
  const ids = [...new Set(productIds)];
  if (!ids.length) return new Map();
  const rows = await prisma.$queryRaw<
    Array<{ productId: number; sold: number }>
  >`
    WITH sold AS (
      SELECT k."productId", SUM(s.quantity) AS qty
        FROM "ProductSKUSnapshot" s
        JOIN "SKU" k ON k.id = s."skuId"
        JOIN "Order" o ON o.id = s."orderId"
       WHERE o.status = 'DELIVERED' AND o."deletedAt" IS NULL AND k."productId" = ANY(${ids}::int[])
       GROUP BY 1),
    returned AS (
      SELECT k."productId", SUM(ri.quantity) AS qty
        FROM "ReturnItem" ri
        JOIN "ReturnRequest" r ON r.id = ri."returnId"
        JOIN "SKU" k ON k.id = ri."skuId"
       WHERE r.status = 'REFUNDED' AND k."productId" = ANY(${ids}::int[])
       GROUP BY 1)
    SELECT sold."productId" AS "productId", GREATEST(sold.qty - COALESCE(returned.qty, 0), 0)::int AS sold
      FROM sold LEFT JOIN returned USING ("productId")`;
  return new Map(rows.map((r) => [r.productId, r.sold]));
}

/** Tổng "Đã bán" của một shop (mọi sản phẩm shop tạo, kể cả sản phẩm đã ẩn). */
export async function soldByShop(
  prisma: PrismaService,
  sellerId: number,
): Promise<number> {
  const [row] = await prisma.$queryRaw<Array<{ sold: number }>>`
    WITH sold AS (
      SELECT COALESCE(SUM(s.quantity), 0) AS qty
        FROM "ProductSKUSnapshot" s
        JOIN "SKU" k ON k.id = s."skuId"
        JOIN "Product" p ON p.id = k."productId"
        JOIN "Order" o ON o.id = s."orderId"
       WHERE o.status = 'DELIVERED' AND o."deletedAt" IS NULL AND p."createdById" = ${sellerId}),
    returned AS (
      SELECT COALESCE(SUM(ri.quantity), 0) AS qty
        FROM "ReturnItem" ri
        JOIN "ReturnRequest" r ON r.id = ri."returnId"
       WHERE r.status = 'REFUNDED' AND r."shopId" = ${sellerId})
    SELECT GREATEST(sold.qty - returned.qty, 0)::int AS sold FROM sold, returned`;
  return row?.sold ?? 0;
}
