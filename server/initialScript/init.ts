import 'dotenv/config';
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
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
