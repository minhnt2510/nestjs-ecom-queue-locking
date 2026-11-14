import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function fix() {
  console.log('🚀 Đang kiểm tra và bổ sung các bảng/cột còn thiếu trong database...');

  // 1. Thêm cột lineTotal vào ProductSKUSnapshot nếu chưa có
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "ProductSKUSnapshot" ADD COLUMN IF NOT EXISTS "lineTotal" INTEGER DEFAULT 0;
  `);
  console.log('  ✓ Đã kiểm tra/thêm cột lineTotal vào ProductSKUSnapshot');

  // Cập nhật lineTotal cho các bản ghi cũ
  await prisma.$executeRawUnsafe(`
    UPDATE "ProductSKUSnapshot" SET "lineTotal" = ("price" * "quantity") WHERE "lineTotal" = 0 OR "lineTotal" IS NULL;
  `);

  // 2. Thêm cột discountAmount vào ProductSKUSnapshot nếu chưa có
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "ProductSKUSnapshot" ADD COLUMN IF NOT EXISTS "discountAmount" INTEGER DEFAULT 0;
  `);
  console.log('  ✓ Đã kiểm tra/thêm cột discountAmount vào ProductSKUSnapshot');

  // 3. Tạo bảng ProductReviewSummary nếu chưa có
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ProductReviewSummary" (
      "productId" INTEGER NOT NULL PRIMARY KEY,
      "reviewCount" INTEGER NOT NULL,
      "averageRating" DOUBLE PRECISION NOT NULL,
      "summary" TEXT NOT NULL,
      "pros" TEXT[] DEFAULT ARRAY[]::TEXT[],
      "cons" TEXT[] DEFAULT ARRAY[]::TEXT[],
      "model" TEXT NOT NULL,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "ProductReviewSummary_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE
    );
  `);
  console.log('  ✓ Đã kiểm tra/tạo bảng ProductReviewSummary');

  console.log('✅ Hoàn tất sửa đổi cơ sở dữ liệu!');
  await prisma.$disconnect();
}

fix().catch((e) => {
  console.error('Lỗi khi fix schema:', e);
  process.exit(1);
});
