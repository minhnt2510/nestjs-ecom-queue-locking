CREATE TYPE "ActorType" AS ENUM ('SELLER', 'BUYER', 'SYSTEM', 'COURIER');

CREATE TABLE "OrderHistory" (
  "id" SERIAL NOT NULL,
  "orderId" INTEGER NOT NULL,
  "oldStatus" "OrderStatus",
  "newStatus" "OrderStatus" NOT NULL,
  "actorType" "ActorType" NOT NULL,
  "actorId" INTEGER,
  "reason" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "OrderHistory_orderId_createdAt_idx" ON "OrderHistory"("orderId", "createdAt");

DO $$ BEGIN
  ALTER TABLE "OrderHistory" ADD CONSTRAINT "OrderHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "PaymentIntent" ADD COLUMN IF NOT EXISTS "qrDataUrl" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN IF NOT EXISTS "transferContent" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN IF NOT EXISTS "receivingAccountNo" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN IF NOT EXISTS "receivingAccountName" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN IF NOT EXISTS "receivingBankBin" TEXT;
