import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  const promos = await prisma.promotion.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      code: true,
      type: true,
      sellerId: true,
      discountType: true,
      discountPercent: true,
      discountAmount: true,
      minOrderValue: true,
      isActive: true,
      startAt: true,
      endAt: true,
      maxUses: true,
      maxDiscount: true,
      audience: true,
    },
  });
  console.log('Promotions count:', promos.length);
  console.log(JSON.stringify(promos, null, 2));
}

main().finally(() => prisma.$disconnect());
