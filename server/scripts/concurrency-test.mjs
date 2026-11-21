/**
 * Kiểm thử đồng thời qua API thật: N người mua cùng đặt COD một SKU còn S sản phẩm.
 * Kỳ vọng: đúng S đơn thành công, N - S bị từ chối vì hết hàng, tồn về 0, không âm kho,
 * sổ kho có đúng S dòng xuất.
 *
 * Chạy trên database THỬ (script tạo tài khoản và đổi tồn kho):
 *   API_URL=http://localhost:3000 DATABASE_URL=... JWT_SECRET=... node scripts/concurrency-test.mjs [skuId] [N] [S]
 * Token đăng nhập được ký trực tiếp bằng JWT_SECRET của server (đăng nhập qua API bị giới hạn 30 lần / 5 phút / IP).
 */
import pg from 'pg';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const API = process.env.API_URL ?? 'http://localhost:3000';
const [skuArg, nArg, sArg] = process.argv.slice(2);
const N = Number(nArg ?? 50);
const STOCK = Number(sArg ?? 10);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

const skuId = Number(
  skuArg ??
    (await db.query(`SELECT k.id FROM "SKU" k JOIN "Product" p ON p.id = k."productId"
                      WHERE p."isPublic" AND p."deletedAt" IS NULL AND k."deletedAt" IS NULL
                      ORDER BY k.id LIMIT 1`)).rows[0].id,
);
const runId = Date.now();
const hash = await bcrypt.hash('Test123!', 10);

// Chuẩn bị N tài khoản người mua và đặt tồn kho về S
const accounts = [];
for (let i = 0; i < N; i++) {
  const email = `conc-${runId}-${i}@test.local`;
  const { rows } = await db.query(
    `INSERT INTO "User"(email, password, name, phone, role, status, "updatedAt")
     VALUES ($1, $2, $3, '0900000000', 'BUYER', 'ACTIVE', now()) RETURNING id`,
    [email, hash, `Người mua thử ${i}`],
  );
  accounts.push({ id: rows[0].id, email });
}
await db.query(`UPDATE "SKU" SET stock = $2 WHERE id = $1`, [skuId, STOCK]);

const call = async (method, path, token, body) => {
  const res = await fetch(API + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json().catch(() => null) };
};

// Mỗi người mua đăng nhập và cho 1 sản phẩm vào giỏ
const buyers = [];
for (const a of accounts) {
  const token = jwt.sign(
    { sub: a.id, email: a.email, roleName: 'BUYER', shopId: a.id },
    process.env.JWT_SECRET,
    { expiresIn: '15m' },
  );
  const cart = await call('POST', '/cart', token, { skuId, quantity: 1 });
  buyers.push({ token, cartItemId: cart.body.id });
}

// Bắn N lệnh đặt hàng cùng lúc
const t0 = Date.now();
const results = await Promise.all(
  buyers.map((b, i) =>
    call('POST', '/buyer/orders', b.token, {
      cartItemIds: [b.cartItemId],
      shippingName: 'Người mua thử',
      shippingPhone: '0900000000',
      shippingAddress: '1 Lê Lợi, Quận 1',
      shippingProvinceCode: 'HO_CHI_MINH',
      requestKey: `conc-${runId}-${i}`,
    }),
  ),
);
const ms = Date.now() - t0;
const ok = results.filter((r) => r.status === 201 || r.status === 200).length;
const stock = (await db.query(`SELECT stock FROM "SKU" WHERE id = $1`, [skuId])).rows[0].stock;
const sales = (
  await db.query(
    `SELECT count(*)::int AS n FROM "InventoryMovement" m
      JOIN "Order" o ON m."refType" = 'ORDER' AND m."refId" = o.id
      JOIN "User" u ON u.id = o."userId"
     WHERE m."skuId" = $1 AND m.type = 'SALE' AND u.email LIKE $2`,
    [skuId, `conc-${runId}-%`],
  )
).rows[0].n;
const statuses = results.reduce((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});

console.log(JSON.stringify({ skuId, buyers: N, initialStock: STOCK, success: ok, rejected: N - ok, statuses, finalStock: stock, saleMovements: sales, elapsedMs: ms }, null, 2));
const pass = ok === STOCK && stock === 0 && sales === STOCK;
console.log(pass ? 'ĐẠT' : 'KHÔNG ĐẠT');
await db.end();
process.exit(pass ? 0 : 1);
