import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

const defaultPermissions = [
  { name: 'role:read', description: 'Xem danh sách role', path: '/roles', method: 'GET' },
  { name: 'role:create', description: 'Tạo role', path: '/roles', method: 'POST' },
  { name: 'role:update', description: 'Cập nhật role', path: '/roles/:id', method: 'PATCH' },
  { name: 'role:delete', description: 'Xóa role', path: '/roles/:id', method: 'DELETE' },
  { name: 'role:assign', description: 'Gán permission cho role', path: '/roles/:id/permissions', method: 'POST' },
  { name: 'permission:read', description: 'Xem danh sách permission', path: '/permissions', method: 'GET' },
  { name: 'permission:create', description: 'Tạo permission', path: '/permissions', method: 'POST' },
  { name: 'permission:update', description: 'Cập nhật permission', path: '/permissions/:id', method: 'PATCH' },
  { name: 'permission:delete', description: 'Xóa permission', path: '/permissions/:id', method: 'DELETE' },
  { name: 'language:create', description: 'Tạo ngôn ngữ', path: '/languages', method: 'POST' },
  { name: 'language:update', description: 'Cập nhật ngôn ngữ', path: '/languages/:id', method: 'PATCH' },
  { name: 'language:delete', description: 'Xóa ngôn ngữ', path: '/languages/:id', method: 'DELETE' },
  { name: 'user:read', description: 'Xem danh sách user', path: '/users', method: 'GET' },
  { name: 'user:create', description: 'Tạo user', path: '/users', method: 'POST' },
  { name: 'user:update', description: 'Cập nhật user', path: '/users/:id', method: 'PATCH' },
  { name: 'user:delete', description: 'Xóa user', path: '/users/:id', method: 'DELETE' },
];

async function main() {
  const roles = await prisma.role.count();
  if (roles === 0) {
    await prisma.role.createMany({
      data: [
        { name: 'ADMIN', description: 'Administrator' },
        { name: 'SELLER', description: 'Seller' },
        { name: 'USER', description: 'Regular user' },
      ],
    });
    console.log('Roles created successfully');
  } else {
    console.log('Roles already exist, skipping');
  }

  await prisma.permission.createMany({
    data: defaultPermissions,
    skipDuplicates: true,
  });
  console.log('Permissions ensured');

  const adminRole = await prisma.role.findFirst({ where: { name: 'ADMIN' } });
  if (adminRole) {
    const allPermissions = await prisma.permission.findMany({
      where: { deletedAt: null },
    });
    await prisma.permissionsRole.createMany({
      data: allPermissions.map((p) => ({ roleId: adminRole.id, permissionId: p.id })),
      skipDuplicates: true,
    });
    console.log('All permissions assigned to ADMIN role');
  }

  const userCount = await prisma.user.count();
  if (userCount === 0 && adminRole) {
    const userRole = await prisma.role.findFirst({ where: { name: 'USER' } });
    const hash = await bcrypt.hash('123456', 10);
    await prisma.user.createMany({
      data: [
        {
          email: 'admin@test.com',
          password: hash,
          name: 'Admin',
          phoneNumber: '0900000001',
          roleId: adminRole.id,
        },
        {
          email: 'minh@test.com',
          password: hash,
          name: 'Minh',
          phoneNumber: '0900000002',
          roleId: userRole?.id ?? adminRole.id,
        },
      ],
      skipDuplicates: true,
    });
    console.log('Default users created (admin@test.com / minh@test.com — 123456)');
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
