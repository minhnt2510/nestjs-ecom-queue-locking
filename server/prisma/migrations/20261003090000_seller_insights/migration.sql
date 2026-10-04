CREATE TABLE "SellerInsightReport" (
  "id" TEXT PRIMARY KEY, "shopId" INTEGER NOT NULL REFERENCES "User"("id"),
  "createdById" INTEGER NOT NULL REFERENCES "User"("id"),
  "days" INTEGER NOT NULL CHECK ("days" IN (7,30)), "requestKey" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'QUEUED' CHECK ("status" IN ('QUEUED','RUNNING','SUCCEEDED','FAILED','UNKNOWN')),
  "rulesVersion" INTEGER NOT NULL DEFAULT 1, "snapshot" JSONB NOT NULL, "result" JSONB,
  "model" TEXT NOT NULL, "estimatedVnd" INTEGER NOT NULL CHECK ("estimatedVnd">0),
  "usage" JSONB, "providerRequestId" TEXT, "error" TEXT,
  "startedAt" TIMESTAMP(3), "finishedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "SellerInsightReport_shopId_requestKey_key" ON "SellerInsightReport"("shopId","requestKey");
CREATE INDEX "SellerInsightReport_shopId_createdAt_idx" ON "SellerInsightReport"("shopId","createdAt");
CREATE INDEX "SellerInsightReport_status_createdAt_idx" ON "SellerInsightReport"("status","createdAt");
CREATE UNIQUE INDEX "SellerInsightReport_one_active_shop" ON "SellerInsightReport"("shopId") WHERE "status" IN ('QUEUED','RUNNING');
CREATE TABLE "SellerInsightAction" (
  "id" TEXT PRIMARY KEY, "reportId" TEXT NOT NULL REFERENCES "SellerInsightReport"("id"),
  "title" TEXT NOT NULL, "reason" TEXT NOT NULL, "evidenceIds" JSONB NOT NULL, "target" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'TODO' CHECK ("status" IN ('TODO','DONE','SKIPPED')), "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "SellerInsightAction_reportId_idx" ON "SellerInsightAction"("reportId");
