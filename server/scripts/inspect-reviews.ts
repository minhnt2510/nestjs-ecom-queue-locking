import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  // Xóa review của sản phẩm đã soft-delete (vô hình trên UI)
  const orphaned = await prisma.review.deleteMany({
    where: { product: { deletedAt: { not: null } } },
  });
  if (orphaned.count > 0) console.log(`Đã xóa ${orphaned.count} review của sản phẩm đã xóa`);

  const total = await prisma.review.count();
  const distinct = await prisma.review.groupBy({
    by: ['productId', 'userId'],
    _count: { _all: true },
    having: { productId: { _count: { gt: 1 } } },
  });
  console.log('Total reviews:', total);
  console.log('Duplicate (productId,userId) groups:', distinct.length);
  const byUser = await prisma.review.groupBy({ by: ['userId'], _count: { _all: true } });
  console.log('By user:', JSON.stringify(byUser));
}

main().finally(() => prisma.$disconnect());
