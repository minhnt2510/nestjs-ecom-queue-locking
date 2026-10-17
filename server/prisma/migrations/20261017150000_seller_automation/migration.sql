-- Tự động hoá cho người bán: cấu hình quy tắc + nhật ký. Chỉ thêm, không đổi/xóa dữ liệu cũ.

CREATE TYPE "AutomationRule" AS ENUM ('AUTO_CONFIRM', 'MARKDOWN', 'LOW_STOCK');
CREATE TYPE "AutomationLogStatus" AS ENUM ('SUCCESS', 'SKIPPED', 'FAILED');

CREATE TABLE "ShopAutomation" (
    "shopId" INTEGER NOT NULL,
    "autoConfirmEnabled" BOOLEAN NOT NULL DEFAULT false,
    "autoConfirmMaxAmount" INTEGER,
    "autoConfirmSkipRisky" BOOLEAN NOT NULL DEFAULT true,
    "autoConfirmCreateShipment" BOOLEAN NOT NULL DEFAULT false,
    "markdownEnabled" BOOLEAN NOT NULL DEFAULT false,
    "markdownIdleDays" INTEGER NOT NULL DEFAULT 30,
    "markdownPercent" INTEGER NOT NULL DEFAULT 15,
    "markdownDurationDays" INTEGER NOT NULL DEFAULT 7,
    "markdownLastRunAt" TIMESTAMP(3),
    "lowStockEnabled" BOOLEAN NOT NULL DEFAULT false,
    "lowStockLastRunAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShopAutomation_pkey" PRIMARY KEY ("shopId")
);
ALTER TABLE "ShopAutomation" ADD CONSTRAINT "ShopAutomation_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "AutomationLog" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "rule" "AutomationRule" NOT NULL,
    "status" "AutomationLogStatus" NOT NULL,
    "message" TEXT NOT NULL,
    "refType" TEXT,
    "refId" INTEGER,
    "details" JSONB,
    "dedupeKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AutomationLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AutomationLog_dedupeKey_key" ON "AutomationLog"("dedupeKey");
CREATE INDEX "AutomationLog_shopId_createdAt_idx" ON "AutomationLog"("shopId", "createdAt");
