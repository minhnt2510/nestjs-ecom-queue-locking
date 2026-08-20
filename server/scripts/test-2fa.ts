/* Test luồng 2FA: enable → activate (TOTP thật) → login cần code → disable. */
import 'dotenv/config';
import { generateSync } from 'otplib';
import { PrismaService } from '../src/shared/services/prisma.service.js';

/** TOTP hiện tại theo chuẩn otplib mà backend dùng (verifySync mặc định). */
function totp(secret: string): string {
  return generateSync({ secret });
}

const BASE = 'http://localhost:3000';
const prisma = new PrismaService();

async function api(path: string, opts: { method?: string; body?: unknown; token?: string } = {}) {
  const res = await fetch(BASE + path, {
    method: opts.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
    },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function main() {
  const user = await prisma.user.findFirst({ where: { email: 'smoke@test.com' } });
  if (!user) throw new Error('smoke@test.com not found');
  await prisma.user.update({ where: { id: user.id }, data: { status: 'ACTIVE', totpSecret: null } });

  const login = await api('/auth/login', { method: 'POST', body: { email: 'smoke@test.com', password: '123456' } });
  const token = login.data.accessToken;
  console.log('1. login ok');

  const enable = await api('/auth/2fa/enable', { method: 'POST', token });
  console.log('2. enable ->', enable.status, '| secret:', Boolean(enable.data?.secret), '| url:', Boolean(enable.data?.otpauthUrl));

  const code = totp(enable.data.secret);
  const activate = await api('/auth/2fa/activate', { method: 'POST', token, body: { secret: enable.data.secret, code } });
  console.log('3. activate ->', activate.status, activate.data?.message ?? '');

  const prof = await api('/profile', { token });
  console.log('4. profile twoFactorEnabled =', prof.data.twoFactorEnabled);

  const noCode = await api('/auth/login', { method: 'POST', body: { email: 'smoke@test.com', password: '123456' } });
  console.log('5. login thiếu mã ->', noCode.status, noCode.data.message);

  const withCode = await api('/auth/login', { method: 'POST', body: { email: 'smoke@test.com', password: '123456', totpCode: totp(enable.data.secret) } });
  console.log('6. login có mã ->', withCode.status, Boolean(withCode.data.accessToken));

  const disable = await api('/auth/2fa/disable', { method: 'POST', token: withCode.data.accessToken, body: { code: totp(enable.data.secret) } });
  console.log('7. disable ->', disable.status, disable.data?.message ?? '');
  const prof2 = await api('/profile', { token: withCode.data.accessToken });
  console.log('8. profile sau disable =', prof2.data.twoFactorEnabled);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
