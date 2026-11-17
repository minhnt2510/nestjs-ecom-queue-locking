import type { Prisma } from '../../../generated/prisma/client.js';

/**
 * Giá hiển thị của sản phẩm (thẻ, danh sách, bộ lọc, sắp xếp) lấy theo SKU:
 * virtualPrice = giá SKU thấp nhất đang bán, basePrice (giá gạch) không thấp hơn giá đó.
 * Gọi sau mọi lần đổi giá hoặc thêm/bớt SKU, trong cùng giao dịch.
 */
export async function syncProductDisplayPrice(
  tx: Prisma.TransactionClient,
  productIds: number[],
) {
  const ids = [...new Set(productIds)];
  if (!ids.length) return;
  await tx.$executeRaw`
    UPDATE "Product" p
       SET "virtual_price" = m.min_price,
           "base_price" = GREATEST(p."base_price", m.min_price)
      FROM (SELECT "productId", MIN(price) AS min_price FROM "SKU"
             WHERE "productId" = ANY(${ids}::int[]) AND "deletedAt" IS NULL GROUP BY "productId") m
     WHERE p.id = m."productId"`;
}
