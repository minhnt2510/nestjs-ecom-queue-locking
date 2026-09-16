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

CREATE INDEX "OrderHistory_orderId_createdAt_idx" ON "OrderHistory"("orderId", "createdAt");
ALTER TABLE "OrderHistory" ADD CONSTRAINT "OrderHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "PaymentIntent" ADD COLUMN "qrDataUrl" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN "transferContent" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN "receivingAccountNo" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN "receivingAccountName" TEXT;
ALTER TABLE "PaymentIntent" ADD COLUMN "receivingBankBin" TEXT;
