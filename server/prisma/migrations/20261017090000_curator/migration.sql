-- Curator: hồ sơ người tuyển chọn + tủ hàng + quy kết đơn. Chỉ thêm, không đổi/xóa dữ liệu cũ.

CREATE TYPE "CuratorStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED');

CREATE TABLE "CuratorProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" "CuratorStatus" NOT NULL DEFAULT 'PENDING',
    "displayName" TEXT NOT NULL,
    "socialChannel" TEXT,
    "niche" TEXT,
    "bio" TEXT,
    "tier" INTEGER NOT NULL DEFAULT 1,
    "maxShowcase" INTEGER NOT NULL DEFAULT 12,
    "clickCount" INTEGER NOT NULL DEFAULT 0,
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "rejectReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CuratorProfile_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CuratorProfile_userId_key" ON "CuratorProfile"("userId");
CREATE INDEX "CuratorProfile_status_idx" ON "CuratorProfile"("status");
ALTER TABLE "CuratorProfile" ADD CONSTRAINT "CuratorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "CuratorShowcaseItem" (
    "id" SERIAL NOT NULL,
    "curatorId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "curatorNote" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CuratorShowcaseItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CuratorShowcaseItem_curatorId_productId_key" ON "CuratorShowcaseItem"("curatorId", "productId");
CREATE INDEX "CuratorShowcaseItem_productId_idx" ON "CuratorShowcaseItem"("productId");
ALTER TABLE "CuratorShowcaseItem" ADD CONSTRAINT "CuratorShowcaseItem_curatorId_fkey" FOREIGN KEY ("curatorId") REFERENCES "CuratorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CuratorShowcaseItem" ADD CONSTRAINT "CuratorShowcaseItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Quy kết: giỏ hàng và đơn hàng ghi tủ hàng curator dẫn tới
ALTER TABLE "CartItem" ADD COLUMN "refCuratorId" INTEGER;
ALTER TABLE "Order" ADD COLUMN "refCuratorId" INTEGER;
CREATE INDEX "Order_refCuratorId_idx" ON "Order"("refCuratorId");
