import 'dotenv/config';
import { randomUUID, createHash } from 'node:crypto';
import pg from 'pg';

const { Client } = pg;

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query(`
    ALTER TABLE "ProductSKUSnapshot" ADD COLUMN IF NOT EXISTS "quantity" INTEGER NOT NULL DEFAULT 1;
  `);
  // Ghi nhận migration đã áp dụng để `prisma migrate` không áp lại
  await client.query(`
    INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, logs, rolled_back_at, started_at, applied_steps_count)
    VALUES ($1, $2, NOW(), '20260820090000_add_snapshot_quantity', 'applied manually', NULL, NOW(), 1)
    ON CONFLICT (id) DO NOTHING
  `, [randomUUID(), createHash('sha256').update('ALTER TABLE "ProductSKUSnapshot" ADD COLUMN "quantity" INTEGER NOT NULL DEFAULT 1;').digest('hex')]);
  console.log('✓ Applied add_snapshot_quantity migration + recorded in _prisma_migrations');
  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
