import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  const routeCount = await prisma.role.count();

  if (routeCount > 0) {
    throw new Error('route already exists');
  }

  await prisma.role.createMany({
    data: [
      { name: 'ADMIN', description: 'Administrator' },
      { name: 'SELLER', description: 'Seller' },
      { name: 'USER', description: 'Regular user' },
    ],
  });
  console.log('Roles created successfully');
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
