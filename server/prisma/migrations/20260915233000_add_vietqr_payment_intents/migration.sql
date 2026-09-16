CREATE TYPE "PaymentIntentStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'REFUND_REQUIRED', 'REFUNDED', 'FAILED');

CREATE TABLE "PaymentIntent" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" "PaymentIntentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" INTEGER NOT NULL,
    "voucherCode" TEXT,
    "voucherPromotionId" INTEGER,
    "shippingName" TEXT,
    "shippingPhone" TEXT,
    "shippingAddress" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "providerPaymentId" TEXT,
    "checkoutUrl" TEXT,
    "bankReference" TEXT,
    "receivedAmount" INTEGER,
    "failureReason" TEXT,
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PaymentIntent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentIntentItem" (
    "id" SERIAL NOT NULL,
    "paymentIntentId" INTEGER NOT NULL,
    "productName" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "discountAmount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "images" JSONB NOT NULL,
    "skuValue" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    CONSTRAINT "PaymentIntentItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentCartLock" (
    "id" SERIAL NOT NULL,
    "paymentIntentId" INTEGER NOT NULL,
    "cartItemId" INTEGER NOT NULL,
    CONSTRAINT "PaymentCartLock_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Order" ADD COLUMN "paymentIntentId" INTEGER;
CREATE UNIQUE INDEX "Order_paymentIntentId_key" ON "Order"("paymentIntentId");
CREATE UNIQUE INDEX "PaymentIntent_providerPaymentId_key" ON "PaymentIntent"("providerPaymentId");
CREATE UNIQUE INDEX "PaymentIntent_bankReference_key" ON "PaymentIntent"("bankReference");
CREATE INDEX "PaymentIntent_userId_status_idx" ON "PaymentIntent"("userId", "status");
CREATE INDEX "PaymentIntent_status_expiresAt_idx" ON "PaymentIntent"("status", "expiresAt");
CREATE UNIQUE INDEX "PaymentCartLock_cartItemId_key" ON "PaymentCartLock"("cartItemId");

ALTER TABLE "Order" ADD CONSTRAINT "Order_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PaymentIntent" ADD CONSTRAINT "PaymentIntent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentIntentItem" ADD CONSTRAINT "PaymentIntentItem_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentIntentItem" ADD CONSTRAINT "PaymentIntentItem_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentCartLock" ADD CONSTRAINT "PaymentCartLock_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PaymentCartLock" ADD CONSTRAINT "PaymentCartLock_cartItemId_fkey" FOREIGN KEY ("cartItemId") REFERENCES "CartItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
