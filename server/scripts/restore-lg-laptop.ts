/**
 * Khôi phục sản phẩm gốc 'Laptop LG Gram 16 inch 2025' (sku LG-LAPTOP-000010)
 * bị cleanup-demo xóa nhầm do regex quá rộng.
 */
import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

async function main() {
  const product = await prisma.product.findFirst({
    where: { sku: 'LG-LAPTOP-000010' },
    include: { translations: true },
  });
  if (!product) {
    console.log('Không tìm thấy LG-LAPTOP-000010');
    return;
  }
  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id: product.id },
      data: { deletedAt: null },
    });
    // Phục hồi liên kết danh mục (Laptop)
    const laptop = await tx.category.findFirst({
      where: { translations: { some: { name: 'Laptop', deletedAt: null } } },
    });
    if (laptop) {
      await tx.productsCategory.create({
        data: { productId: product.id, categoryId: laptop.id },
      });
    }
  });
  console.log(`✓ Đã khôi phục ${product.sku} (id=${product.id})`);
}

main().finally(() => prisma.$disconnect());
