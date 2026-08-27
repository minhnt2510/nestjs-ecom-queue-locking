import { Pool } from 'pg';
import 'dotenv/config';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });

async function main() {
  const { rows } = await pool.query(`SELECT id, "shopName" FROM "User" WHERE "shopName" ILIKE '%Minh%' LIMIT 1`);
  const user = rows[0];

  if (!user) {
    console.log('User not found');
    return;
  }

  const result = await pool.query(`UPDATE "Product" SET "createdById" = $1`, [user.id]);

  console.log(`Updated ${result.rowCount} products to seller ${user.id} (${user.shopName})`);
  await pool.end();
}

main().catch(console.error);
