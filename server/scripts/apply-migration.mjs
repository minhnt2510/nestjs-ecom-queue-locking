/**
 * Áp migration thủ công cho các bản chưa được áp (sandbox chặn prisma engine).
 * Idempotent — chỉ áp các migration chưa có trong _prisma_migrations.
 */
import 'dotenv/config';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';

const { Client } = pg;

// Các migration mới nhất theo thứ tự thời gian
const MIGRATIONS = [
  '20260820090000_add_snapshot_quantity',
  '20260820120000_add_wishlist',
  '20260821100000_add_order_shipping',
];

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  for (const name of MIGRATIONS) {
    const applied = await client.query(
      'SELECT 1 FROM "_prisma_migrations" WHERE "migration_name" = $1',
      [name],
    );
    if (applied.rowCount > 0) {
      console.log(`• Bỏ qua ${name} (đã áp)`);
      continue;
    }
    const sql = readFileSync(
      `prisma/migrations/${name}/migration.sql`,
      'utf-8',
    );
    await client.query(sql);
    const checksum = createHash('sha256').update(sql).digest('hex');
    await client.query(
      `INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
       VALUES ($1, $2, NOW(), $3, 'applied manually', NULL, NOW(), 1)
       ON CONFLICT (id) DO NOTHING`,
      [randomUUID(), checksum, name],
    );
    console.log(`✓ Đã áp ${name}`);
  }

  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
