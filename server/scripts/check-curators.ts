import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function main() {
  const list = await prisma.curatorProfile.findMany({
    include: {
      user: { select: { id: true, email: true, name: true } },
      items: { include: { product: true } },
    },
  });
  console.log('Curator profiles count:', list.length);
  console.log(JSON.stringify(list, null, 2));
}

main().finally(() => prisma.$disconnect());
