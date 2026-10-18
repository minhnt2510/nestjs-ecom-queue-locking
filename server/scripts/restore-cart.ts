import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  const user = await prisma.user.findFirst({ where: { email: 'minhnt2510@gmail.com' } });
  if (!user) return;

  // Find 1 SKU from Shop 51 and 1 SKU from Shop 52
  const skuShop51 = await prisma.sKU.findFirst({
    where: { product: { createdById: 51, deletedAt: null } },
  });
  const skuShop52 = await prisma.sKU.findFirst({
    where: { product: { createdById: 52, deletedAt: null } },
  });

  if (skuShop51) {
    await prisma.cartItem.upsert({
      where: { userId_skuId: { userId: user.id, skuId: skuShop51.id } },
      update: { quantity: 1 },
      create: { userId: user.id, skuId: skuShop51.id, quantity: 1 },
    });
    console.log(`Added SKU ${skuShop51.id} (Shop 51) to cart`);
  }

  if (skuShop52) {
    await prisma.cartItem.upsert({
      where: { userId_skuId: { userId: user.id, skuId: skuShop52.id } },
      update: { quantity: 1 },
      create: { userId: user.id, skuId: skuShop52.id, quantity: 1 },
    });
    console.log(`Added SKU ${skuShop52.id} (Shop 52) to cart`);
  }

  console.log('Cart items restored for browser demo!');
}

main().finally(() => prisma.$disconnect());
