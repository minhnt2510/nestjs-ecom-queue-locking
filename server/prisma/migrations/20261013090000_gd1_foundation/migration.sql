-- GĐ1 — nền: hàng đợi công việc, outbox, nhật ký thao tác, sổ kho, thông tin SKU, chống đặt lặp.
-- Sao lưu trước khi chạy:  pg_dump -Fc -f backup_truoc_gd1.dump "<DATABASE_URL>"

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'DEAD');

-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('INITIAL', 'IMPORT', 'ADJUST', 'SALE', 'RESERVE', 'RELEASE', 'CANCEL_RESTOCK', 'RETURN_RESTOCK');

-- AlterTable
ALTER TABLE "SKU" ADD COLUMN     "sellerSku" TEXT,
ADD COLUMN     "barcode" TEXT,
ADD COLUMN     "weightGram" INTEGER,
ADD COLUMN     "lengthCm" INTEGER,
ADD COLUMN     "widthCm" INTEGER,
ADD COLUMN     "heightCm" INTEGER,
ADD COLUMN     "lowStockThreshold" INTEGER;

-- CreateTable
CREATE TABLE "BackgroundJob" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "lockedBy" TEXT,
    "lockedUntil" TIMESTAMP(3),
    "lastError" TEXT,
    "dedupeKey" TEXT,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DomainEvent" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "aggregateType" TEXT NOT NULL,
    "aggregateId" INTEGER NOT NULL,
    "shopId" INTEGER,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "processedAt" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DomainEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerAuditLog" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "actorId" INTEGER,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" INTEGER NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryMovement" (
    "id" SERIAL NOT NULL,
    "skuId" INTEGER NOT NULL,
    "shopId" INTEGER,
    "type" "InventoryMovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "stockAfter" INTEGER NOT NULL,
    "reason" TEXT,
    "referenceType" TEXT,
    "referenceId" INTEGER,
    "actorId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckoutRequest" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "requestKey" TEXT NOT NULL,
    "orderIds" INTEGER[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CheckoutRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BackgroundJob_dedupeKey_key" ON "BackgroundJob"("dedupeKey");

-- CreateIndex
CREATE INDEX "BackgroundJob_status_runAt_idx" ON "BackgroundJob"("status", "runAt");

-- CreateIndex
CREATE INDEX "BackgroundJob_type_status_idx" ON "BackgroundJob"("type", "status");

-- CreateIndex
CREATE INDEX "DomainEvent_processedAt_id_idx" ON "DomainEvent"("processedAt", "id");

-- CreateIndex
CREATE INDEX "DomainEvent_aggregateType_aggregateId_idx" ON "DomainEvent"("aggregateType", "aggregateId");

-- CreateIndex
CREATE INDEX "SellerAuditLog_shopId_createdAt_idx" ON "SellerAuditLog"("shopId", "createdAt");

-- CreateIndex
CREATE INDEX "SellerAuditLog_entityType_entityId_idx" ON "SellerAuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "InventoryMovement_skuId_createdAt_idx" ON "InventoryMovement"("skuId", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryMovement_shopId_createdAt_idx" ON "InventoryMovement"("shopId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryMovement_type_referenceType_referenceId_skuId_key" ON "InventoryMovement"("type", "referenceType", "referenceId", "skuId");

-- CreateIndex
CREATE UNIQUE INDEX "CheckoutRequest_userId_requestKey_key" ON "CheckoutRequest"("userId", "requestKey");

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Số dư đầu kỳ: mỗi SKU hiện có một dòng INITIAL bằng tồn hiện tại,
-- để luôn đúng bất biến: SKU.stock = tổng quantity của các movement của SKU đó.
INSERT INTO "InventoryMovement" ("skuId", "shopId", "type", "quantity", "stockAfter", "reason", "referenceType", "referenceId")
SELECT s."id", p."createdById", 'INITIAL', s."stock", s."stock", 'Số dư đầu kỳ khi bật sổ kho (GĐ1)', 'SKU', s."id"
FROM "SKU" s
JOIN "Product" p ON p."id" = s."productId";
