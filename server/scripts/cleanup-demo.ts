/**
 * Dọn sản phẩm do seed-demo tạo (theo pattern sku) để chạy lại seed sạch.
 * Soft-delete sản phẩm + xóa review đi kèm (tránh FK với order snapshot).
 *
 * Chạy: node dist/scripts/cleanup-demo.js (sau khi tsc biên dịch)
 */
import 'dotenv/config';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

// Pattern sku của seed-demo (brand-CATEGORY-<slug-có-chữ>).
// Yêu cầu phần slug có ít nhất 1 chữ cái để không trùng pattern cũ (6 chữ số).
const SEED_SKU_RE =
  /^(APPLE|SAMSUNG|XIAOMI|OPPO|HUAWEI|REALME|DELL|ASUS|HP|BOSE|JBL|SONY|LG|LOGITECH|CANON)-(PHONE|LAPTOP|TABLET|HEADPHONE|SMARTWATCH|MONITOR|KEYBOARD|MOUSE|SPEAKER|CHARGER|CAMERA|SMART-HOME)-[a-z0-9-]*[a-z][a-z0-9-]*$/;

async function main() {
  const products = await prisma.product.findMany({
    where: { deletedAt: null },
    select: { id: true, sku: true },
  });
  const targets = products.filter((p) => SEED_SKU_RE.test(p.sku));
  const ids = targets.map((t) => t.id);

  if (ids.length === 0) {
    console.log('Không có sản phẩm seed nào để dọn');
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.review.deleteMany({ where: { productId: { in: ids } } });
    await tx.productsCategory.deleteMany({
      where: { productId: { in: ids } },
    });
    await tx.product.updateMany({
      where: { id: { in: ids } },
      data: { deletedAt: new Date() },
    });
  });

  console.log(`✓ Đã soft-delete ${ids.length} sản phẩm seed: ${targets.map((t) => t.sku).join(', ')}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
