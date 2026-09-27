CREATE TYPE "StudioJobStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'UNKNOWN');
CREATE TABLE "StudioAsset" (
 "id" TEXT PRIMARY KEY, "shopId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "createdById" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "kind" TEXT NOT NULL,
 "storageKey" TEXT NOT NULL UNIQUE, "storage" TEXT NOT NULL, "mime" TEXT NOT NULL,
 "width" INTEGER NOT NULL, "height" INTEGER NOT NULL, "bytes" INTEGER NOT NULL,
 "deletedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE "StudioJob" (
 "id" TEXT PRIMARY KEY, "shopId" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "createdById" INTEGER NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "requestKey" TEXT NOT NULL,
 "payloadHash" TEXT NOT NULL, "type" TEXT NOT NULL, "style" TEXT NOT NULL, "prompt" TEXT NOT NULL,
 "sourceAssetId" TEXT REFERENCES "StudioAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE, "productId" INTEGER REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE,
 "resultAssetId" TEXT REFERENCES "StudioAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE, "model" TEXT NOT NULL,
 "status" "StudioJobStatus" NOT NULL DEFAULT 'QUEUED', "providerRequestId" TEXT,
 "errorCode" TEXT, "startedAt" TIMESTAMP(3), "finishedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE ("shopId", "requestKey")
);
CREATE TABLE "StudioBudgetEntry" (
 "id" TEXT PRIMARY KEY, "jobId" TEXT NOT NULL UNIQUE REFERENCES "StudioJob"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "estimatedVnd" INTEGER NOT NULL CHECK ("estimatedVnd" > 0), "releasedAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StudioAsset_shopId_deletedAt_createdAt_idx" ON "StudioAsset"("shopId", "deletedAt", "createdAt");
CREATE INDEX "StudioJob_status_createdAt_idx" ON "StudioJob"("status", "createdAt");
CREATE INDEX "StudioJob_shopId_createdAt_idx" ON "StudioJob"("shopId", "createdAt");
