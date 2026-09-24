-- CreateEnum
CREATE TYPE "SellerPostType" AS ENUM ('NEW_PRODUCT', 'ANNOUNCEMENT', 'STORY');

-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'FOLLOW';

-- DropIndex
DROP INDEX "OrderHistory_orderId_createdAt_idx";

-- AlterTable
ALTER TABLE "PaymentIntent" ALTER COLUMN "idempotencyKey" DROP DEFAULT;

-- CreateTable
CREATE TABLE "SellerFollow" (
    "id" SERIAL NOT NULL,
    "followerId" INTEGER NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerFollow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SellerPost" (
    "id" SERIAL NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "type" "SellerPostType" NOT NULL DEFAULT 'ANNOUNCEMENT',
    "content" TEXT NOT NULL,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "productId" INTEGER,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerPost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SellerFollow_sellerId_idx" ON "SellerFollow"("sellerId");

-- CreateIndex
CREATE INDEX "SellerFollow_followerId_idx" ON "SellerFollow"("followerId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerFollow_followerId_sellerId_key" ON "SellerFollow"("followerId", "sellerId");

-- CreateIndex
CREATE INDEX "SellerPost_sellerId_createdAt_idx" ON "SellerPost"("sellerId", "createdAt");

-- AddForeignKey
ALTER TABLE "SellerFollow" ADD CONSTRAINT "SellerFollow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerFollow" ADD CONSTRAINT "SellerFollow_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerPost" ADD CONSTRAINT "SellerPost_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerPost" ADD CONSTRAINT "SellerPost_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
