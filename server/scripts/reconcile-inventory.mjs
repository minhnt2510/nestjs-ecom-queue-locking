/**
 * GĐ1.10 — Đối chiếu sổ kho: với mỗi SKU, tồn hiện tại phải bằng tổng `quantity` của
 * các InventoryMovement (dòng INITIAL do migration GĐ1 tạo là số dư đầu kỳ).
 * Chỉ đọc, không sửa dữ liệu.
 *
 *   node scripts/reconcile-inventory.mjs            # toàn sàn
 *   node scripts/reconcile-inventory.mjs <shopId>   # một shop
 */
import 'dotenv/config';
import pg from 'pg';

const shopId = process.argv[2] ? Number(process.argv[2]) : undefined;
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const params = shopId ? [shopId] : [];
  const { rows } = await client.query(
    `SELECT s."id" AS "skuId", s."stock", COALESCE(SUM(m."quantity"), 0)::int AS "ledger",
            COUNT(m."id")::int AS "movements"
       FROM "SKU" s
       JOIN "Product" p ON p."id" = s."productId"
       LEFT JOIN "InventoryMovement" m ON m."skuId" = s."id"
      ${shopId ? 'WHERE p."createdById" = $1' : ''}
      GROUP BY s."id", s."stock"
      ORDER BY s."id"`,
    params,
  );
  const bad = rows.filter((r) => r.stock !== r.ledger);
  console.log(`Đã kiểm ${rows.length} SKU${shopId ? ` của shop #${shopId}` : ''}.`);
  if (bad.length === 0) {
    console.log('ĐẠT: tồn của mọi SKU khớp tổng sổ kho.');
  } else {
    console.log(`LỆCH ${bad.length} SKU (tồn hiện tại ≠ tổng movement):`);
    console.table(bad.slice(0, 50));
    process.exitCode = 1;
  }
} finally {
  await client.end();
}
