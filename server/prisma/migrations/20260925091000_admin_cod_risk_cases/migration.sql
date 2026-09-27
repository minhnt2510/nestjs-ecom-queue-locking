CREATE TYPE "RiskSubjectType" AS ENUM ('BUYER', 'SELLER');
CREATE TYPE "RiskRule" AS ENUM ('BUYER_CANCEL', 'SELLER_CANCEL', 'SELLER_RETURN');
CREATE TYPE "RiskPriority" AS ENUM ('MEDIUM', 'HIGH');
CREATE TYPE "RiskCaseStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED');

CREATE TABLE "RiskCase" (
    "id" SERIAL NOT NULL,
    "subjectType" "RiskSubjectType" NOT NULL,
    "subjectId" INTEGER NOT NULL,
    "rule" "RiskRule" NOT NULL,
    "priority" "RiskPriority" NOT NULL,
    "status" "RiskCaseStatus" NOT NULL DEFAULT 'OPEN',
    "eventCount" INTEGER NOT NULL,
    "denominator" INTEGER NOT NULL,
    "ratio" DOUBLE PRECISION NOT NULL,
    "snapshotValue" DOUBLE PRECISION NOT NULL,
    "evidence" JSONB NOT NULL,
    "evidenceVersion" TEXT NOT NULL,
    "lastAdverseEventId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RiskCase_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RiskCaseEvent" (
    "id" SERIAL NOT NULL,
    "caseId" INTEGER NOT NULL,
    "actorId" INTEGER,
    "action" TEXT NOT NULL,
    "reason" TEXT,
    "evidence" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RiskCaseEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RiskCase_subjectType_subjectId_rule_key" ON "RiskCase"("subjectType", "subjectId", "rule");
CREATE INDEX "RiskCase_status_priority_updatedAt_idx" ON "RiskCase"("status", "priority", "updatedAt");
CREATE INDEX "RiskCaseEvent_caseId_createdAt_idx" ON "RiskCaseEvent"("caseId", "createdAt");
ALTER TABLE "RiskCaseEvent" ADD CONSTRAINT "RiskCaseEvent_caseId_fkey" FOREIGN KEY ("caseId") REFERENCES "RiskCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Order_paymentMethod_deletedAt_createdAt_idx" ON "Order"("paymentMethod", "deletedAt", "createdAt");
CREATE INDEX "Order_userId_paymentMethod_createdAt_idx" ON "Order"("userId", "paymentMethod", "createdAt");
CREATE INDEX "Order_createdById_paymentMethod_createdAt_idx" ON "Order"("createdById", "paymentMethod", "createdAt");
CREATE INDEX "OrderHistory_orderId_newStatus_actorType_idx" ON "OrderHistory"("orderId", "newStatus", "actorType");
