/**
 * Đối soát ví shop (chỉ đọc, không sửa dữ liệu).
 *   node scripts/reconcile-wallets.mjs
 *
 * Với mỗi ví kiểm:
 *   1. Số dư ví = tổng mọi bút toán của ví.
 *   2. Số dư ví = balanceAfter của bút toán mới nhất.
 *   3. Mỗi đơn có tối đa một bút toán doanh thu (REVENUE).
 *   4. Không đơn nào bị hoàn nhiều hơn doanh thu đã ghi.
 * Thoát với mã 1 nếu có chỗ lệch.
 */
import 'dotenv/config';
import pg from 'pg';

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
let problems = 0;
const say = (s) => console.log(s);

const wallets = await client.query(`
  SELECT w.id, w."userId", w.balance::text AS balance,
         COALESCE(SUM(t.amount), 0)::text AS sum,
         (SELECT t2."balanceAfter"::text FROM "WalletTransaction" t2 WHERE t2."walletId" = w.id ORDER BY t2."createdAt" DESC, t2.id DESC LIMIT 1) AS last
    FROM "Wallet" w LEFT JOIN "WalletTransaction" t ON t."walletId" = w.id
   GROUP BY w.id ORDER BY w.id`);
say(`Ví: ${wallets.rowCount}`);
for (const w of wallets.rows) {
  const issues = [];
  if (w.balance !== w.sum) issues.push(`số dư ${w.balance} ≠ tổng bút toán ${w.sum}`);
  if (w.last !== null && w.balance !== w.last) issues.push(`số dư ${w.balance} ≠ balanceAfter mới nhất ${w.last}`);
  if (issues.length) {
    problems++;
    say(`  LỆCH  ví #${w.id} (shop #${w.userId}): ${issues.join('; ')}`);
  }
}

const dupRevenue = await client.query(`
  SELECT "walletId", "referenceId", COUNT(*)::int AS n FROM "WalletTransaction"
   WHERE type = 'REVENUE' AND "referenceType" = 'ORDER'
   GROUP BY 1, 2 HAVING COUNT(*) > 1`);
for (const r of dupRevenue.rows) {
  problems++;
  say(`  LỆCH  ví #${r.walletId}: đơn #${r.referenceId} có ${r.n} bút toán doanh thu`);
}

const overRefund = await client.query(`
  WITH rev AS (
    SELECT "walletId", "referenceId" AS order_id, SUM(amount) AS revenue FROM "WalletTransaction"
     WHERE type = 'REVENUE' AND "referenceType" = 'ORDER' GROUP BY 1, 2),
  ded AS (
    SELECT t."walletId", COALESCE(r."orderId", t."referenceId") AS order_id, -SUM(t.amount) AS deducted
      FROM "WalletTransaction" t LEFT JOIN "ReturnRequest" r ON t."referenceType" = 'RETURN' AND r.id = t."referenceId"
     WHERE t.type = 'REFUND' GROUP BY 1, 2)
  SELECT rev."walletId", rev.order_id, rev.revenue::text, ded.deducted::text
    FROM rev JOIN ded USING ("walletId", order_id) WHERE ded.deducted > rev.revenue`);
for (const r of overRefund.rows) {
  problems++;
  say(`  LỆCH  ví #${r.walletId}: đơn #${r.order_id} bị hoàn ${r.deducted} > doanh thu đã ghi ${r.revenue}`);
}

say(problems ? `\nCó ${problems} chỗ lệch.` : '\nKhông có chỗ lệch.');
await client.end();
process.exitCode = problems ? 1 : 0;
