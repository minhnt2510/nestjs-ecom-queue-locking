import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  const sku = await prisma.sKU.findFirst({ where: { id: 99 }, select: { id: true, stock: true, value: true } });
  console.log('SKU 99:', JSON.stringify(sku));
  const snaps = await prisma.productSKUSnapshot.findMany({
    where: { skuId: 99 },
    orderBy: { id: 'desc' },
    take: 6,
    select: { id: true, orderId: true, quantity: true, skuId: true, price: true },
  });
  console.log('Snapshots for sku 99:', JSON.stringify(snaps, null, 1));
  const orders = await prisma.order.findMany({
    where: { id: { in: [10, 11] } },
    select: { id: true, status: true, userId: true },
  });
  console.log('Orders:', JSON.stringify(orders));
}

main().finally(() => prisma.$disconnect());
