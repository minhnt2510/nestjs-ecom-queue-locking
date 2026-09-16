CREATE TYPE "PaymentMethod" AS ENUM ('COD', 'VIETQR');
ALTER TABLE "Order" ADD COLUMN "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'COD';
ALTER TABLE "PaymentIntent" ADD COLUMN "idempotencyKey" TEXT NOT NULL DEFAULT gen_random_uuid()::text;
ALTER TABLE "PaymentIntent" ADD COLUMN "provider" TEXT NOT NULL DEFAULT 'mock';
ALTER TABLE "PaymentIntent" ADD COLUMN "refundReviewedById" INTEGER;
ALTER TABLE "PaymentIntent" ADD COLUMN "refundNote" TEXT;
CREATE UNIQUE INDEX "PaymentIntent_idempotencyKey_key" ON "PaymentIntent"("idempotencyKey");
CREATE TABLE "PaymentEvent" (
  "id" SERIAL NOT NULL,
  "paymentIntentId" INTEGER,
  "provider" TEXT NOT NULL,
  "reference" TEXT,
  "eventType" TEXT NOT NULL,
  "accepted" BOOLEAN NOT NULL DEFAULT false,
  "payload" JSONB NOT NULL,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PaymentEvent_provider_reference_key" ON "PaymentEvent"("provider", "reference");
CREATE INDEX "PaymentEvent_paymentIntentId_processedAt_idx" ON "PaymentEvent"("paymentIntentId", "processedAt");
ALTER TABLE "PaymentEvent" ADD CONSTRAINT "PaymentEvent_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
