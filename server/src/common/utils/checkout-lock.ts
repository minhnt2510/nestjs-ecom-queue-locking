import type { Prisma } from '../../../generated/prisma/client.js';

/**
 * Khóa checkout theo người mua (pg_advisory_xact_lock trong transaction hiện tại).
 * COD và VNPAY cùng gọi để hai luồng không xử lý chồng cùng một giỏ hàng
 * và một lần nhấn lặp phải chờ lần trước commit.
 */
export async function lockCheckout(
  tx: Prisma.TransactionClient,
  userId: number,
) {
  const key = 1_900_000_000 + userId;
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(${key}::bigint)::text AS locked`;
}
