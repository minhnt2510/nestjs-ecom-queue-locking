import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaService } from '../src/core/prisma/prisma.service.js';

/**
 * Khởi tạo tài khoản mặc định cho DB mới (v2: quyền theo role tĩnh trong code, không còn bảng Role/Permission/Language).
 * Idempotent: chạy lại không tạo trùng.
 */
const prisma = new PrismaService();

async function main() {
  const hash = await bcrypt.hash('123456', 10);
  const accounts = [
    {
      email: 'admin@test.com',
      name: 'Admin',
      phone: '0900000001',
      role: 'ADMIN' as const,
    },
    {
      email: 'minh@test.com',
      name: 'Minh',
      phone: '0900000002',
      role: 'BUYER' as const,
    },
  ];
  for (const a of accounts) {
    await prisma.user.upsert({
      where: { email: a.email },
      update: {},
      create: { ...a, password: hash },
    });
  }

  const seller = await prisma.user.upsert({
    where: { email: 'seller@test.com' },
    update: {},
    create: {
      email: 'seller@test.com',
      password: hash,
      name: 'Seller Demo',
      phone: '0900000003',
      role: 'SELLER',
    },
  });
  await prisma.shop.upsert({
    where: { sellerId: seller.id },
    update: {},
    create: {
      sellerId: seller.id,
      name: 'Cửa hàng demo',
      pickupAddress: 'Hà Nội',
      applicationStatus: 'APPROVED',
    },
  });
  console.log(
    'Tài khoản mặc định: admin@test.com / minh@test.com / seller@test.com — mật khẩu 123456',
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    void prisma.$disconnect();
    process.exit(1);
  });
