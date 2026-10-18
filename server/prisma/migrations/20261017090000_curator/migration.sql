-- Curator: hồ sơ người tuyển chọn + tủ hàng + quy kết đơn. Chỉ thêm, không đổi/xóa dữ liệu cũ.

DO $$ BEGIN CREATE TYPE "CuratorStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'); EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS "CuratorProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" "CuratorStatus" NOT NULL DEFAULT 'PENDING',
    "displayName" TEXT NOT NULL DEFAULT '',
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
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CuratorProfile_pkey" PRIMARY KEY ("id")
);

-- Ensure all columns needed by CuratorProfile exist
ALTER TABLE "CuratorProfile"
  ADD COLUMN IF NOT EXISTS "displayName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "socialChannel" TEXT,
  ADD COLUMN IF NOT EXISTS "niche" TEXT,
  ADD COLUMN IF NOT EXISTS "bio" TEXT,
  ADD COLUMN IF NOT EXISTS "tier" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "maxShowcase" INTEGER NOT NULL DEFAULT 12,
  ADD COLUMN IF NOT EXISTS "clickCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "reviewedById" INTEGER,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "rejectReason" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "CuratorProfile_userId_key" ON "CuratorProfile"("userId");
CREATE INDEX IF NOT EXISTS "CuratorProfile_status_idx" ON "CuratorProfile"("status");
DO $$ BEGIN
  ALTER TABLE "CuratorProfile" ADD CONSTRAINT "CuratorProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "CuratorShowcaseItem" (
    "id" SERIAL NOT NULL,
    "curatorId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "curatorNote" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CuratorShowcaseItem_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CuratorShowcaseItem_curatorId_productId_key" ON "CuratorShowcaseItem"("curatorId", "productId");
CREATE INDEX IF NOT EXISTS "CuratorShowcaseItem_productId_idx" ON "CuratorShowcaseItem"("productId");
DO $$ BEGIN
  ALTER TABLE "CuratorShowcaseItem" ADD CONSTRAINT "CuratorShowcaseItem_curatorId_fkey" FOREIGN KEY ("curatorId") REFERENCES "CuratorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
DO $$ BEGIN
  ALTER TABLE "CuratorShowcaseItem" ADD CONSTRAINT "CuratorShowcaseItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

-- Quy kết: giỏ hàng và đơn hàng ghi tủ hàng curator dẫn tới
ALTER TABLE "CartItem" ADD COLUMN IF NOT EXISTS "refCuratorId" INTEGER;
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "refCuratorId" INTEGER;
CREATE INDEX IF NOT EXISTS "Order_refCuratorId_idx" ON "Order"("refCuratorId");
