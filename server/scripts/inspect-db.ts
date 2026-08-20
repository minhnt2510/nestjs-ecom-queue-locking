import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  const [total, publicCount, byBrand, dups] = await Promise.all([
    prisma.product.count(),
    prisma.product.count({ where: { isPublic: true, deletedAt: null } }),
    prisma.product.groupBy({
      by: ['brandId'],
      _count: { _all: true },
      where: { deletedAt: null },
    }),
    prisma.product.groupBy({
      by: ['sku'],
      _count: { _all: true },
      having: { sku: { _count: { gt: 1 } } },
    }),
  ]);
  console.log('TOTAL rows:', total, '| public:', publicCount);
  console.log('By brandId:', JSON.stringify(byBrand));
  console.log('Duplicate skus:', dups.length);
}

main().finally(() => prisma.$disconnect());
