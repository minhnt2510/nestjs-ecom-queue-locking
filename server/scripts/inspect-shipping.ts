import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  const order = await prisma.order.findFirst({
    where: { id: 14 },
    select: { id: true, shippingName: true, shippingPhone: true, shippingAddress: true },
  });
  console.log(JSON.stringify(order, null, 1));
}

main().finally(() => prisma.$disconnect());
