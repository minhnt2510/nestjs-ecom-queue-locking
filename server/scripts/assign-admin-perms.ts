import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  const admin = await prisma.role.findFirst({ where: { name: 'ADMIN' } });
  if (!admin) return;
  const perms = await prisma.permission.findMany({
    where: { deletedAt: null },
  });
  const ids = [...new Set([...admin.permissionIds, ...perms.map((p) => p.id)])];
  await prisma.role.update({
    where: { id: admin.id },
    data: { permissionIds: ids },
  });
  console.log(
    `✓ Gán ${ids.length - admin.permissionIds.length} permission mới cho ADMIN`,
  );
}

main().finally(() => prisma.$disconnect());
