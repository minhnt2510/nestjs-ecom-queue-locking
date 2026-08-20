import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  const admin = await prisma.role.findFirst({ where: { name: 'ADMIN' } });
  if (!admin) return;
  const perms = await prisma.permission.findMany({ where: { deletedAt: null } });
  const res = await prisma.permissionsRole.createMany({
    data: perms.map((p) => ({ roleId: admin.id, permissionId: p.id })),
    skipDuplicates: true,
  });
  console.log(`✓ Gán ${res.count} permission mới cho ADMIN`);
}

main().finally(() => prisma.$disconnect());
