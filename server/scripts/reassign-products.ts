import pkg from '@prisma/client';
const { PrismaClient } = pkg;
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  const user = await prisma.user.findFirst({
    where: { shopName: { contains: 'Minh', mode: 'insensitive' } },
  });

  if (!user) {
    console.log('User not found');
    return;
  }

  const result = await prisma.product.updateMany({
    data: {
      createdById: user.id,
    },
  });

  console.log(`Updated ${result.count} products to seller ${user.id} (${user.shopName})`);
  await prisma.$disconnect();
}

main().catch(console.error);
