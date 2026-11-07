-- UC28: hồ sơ đăng ký mở shop chờ sàn duyệt
CREATE TYPE "SellerApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

ALTER TABLE "User" ADD COLUMN "sellerApplicationStatus" "SellerApplicationStatus";
ALTER TABLE "User" ADD COLUMN "sellerApplicationNote" TEXT;
ALTER TABLE "User" ADD COLUMN "sellerAppliedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "sellerReviewedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN "sellerReviewedById" INTEGER;

-- Dữ liệu cũ: chủ shop (không phải nhân viên) đang hoạt động coi như hồ sơ đã duyệt.
UPDATE "User" u SET "sellerApplicationStatus" = 'APPROVED', "sellerAppliedAt" = u."createdAt"
FROM "Role" r
WHERE u."roleId" = r."id" AND r."name" = 'SELLER' AND u."parentSellerId" IS NULL
  AND u."status" = 'ACTIVE' AND u."deletedAt" IS NULL AND u."sellerApplicationStatus" IS NULL;

-- Đăng ký shop cũ còn bị khóa mà chưa có sản phẩm nào: coi như hồ sơ đang chờ duyệt.
UPDATE "User" u SET "sellerApplicationStatus" = 'PENDING', "sellerAppliedAt" = u."createdAt"
FROM "Role" r
WHERE u."roleId" = r."id" AND r."name" = 'SELLER' AND u."parentSellerId" IS NULL
  AND u."status" = 'BLOCKED' AND u."deletedAt" IS NULL AND u."sellerApplicationStatus" IS NULL
  AND u."shopName" IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM "Product" p WHERE p."createdById" = u."id");
