-- GĐ2: bộ máy khuyến mãi (voucher mới, combo, flash sale có suất, lượt dùng) và tổng tiền trên đơn.
-- Viết tay; chỉ thêm cột/bảng, không xóa dữ liệu. Đơn cũ được tính lại tổng tiền từ snapshot.

-- AlterEnum
ALTER TYPE "PromotionType" ADD VALUE IF NOT EXISTS 'COMBO';

-- CreateEnum
CREATE TYPE "PromotionDiscountType" AS ENUM ('PERCENT', 'AMOUNT', 'FREESHIP');
CREATE TYPE "PromotionAudience" AS ENUM ('ALL', 'FOLLOWERS', 'NEW_BUYERS', 'RETURNING');
CREATE TYPE "ComboType" AS ENUM ('BUY_X_GET_Y', 'MULTI_BUY', 'BUNDLE_PRICE');
CREATE TYPE "RedemptionStatus" AS ENUM ('RESERVED', 'USED', 'RELEASED');

-- AlterTable Promotion
ALTER TABLE "Promotion" ALTER COLUMN "discountPercent" SET DEFAULT 0;
ALTER TABLE "Promotion"
  ADD COLUMN "discountType" "PromotionDiscountType" NOT NULL DEFAULT 'PERCENT',
  ADD COLUMN "discountAmount" INTEGER,
  ADD COLUMN "maxDiscount" INTEGER,
  ADD COLUMN "minOrderValue" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "perUserLimit" INTEGER,
  ADD COLUMN "audience" "PromotionAudience" NOT NULL DEFAULT 'ALL',
  ADD COLUMN "comboType" "ComboType",
  ADD COLUMN "comboBuyQty" INTEGER,
  ADD COLUMN "comboGetQty" INTEGER,
  ADD COLUMN "comboPercent" DOUBLE PRECISION,
  ADD COLUMN "comboPrice" INTEGER;

-- AlterTable Order
ALTER TABLE "Order"
  ADD COLUMN "itemsSubtotal" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "productDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "comboDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "voucherDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "shippingFee" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "shippingDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "totalAmount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable PaymentIntent
ALTER TABLE "PaymentIntent" ADD COLUMN "pricing" JSONB;

-- CreateTable FlashSaleItem
CREATE TABLE "FlashSaleItem" (
    "id" SERIAL NOT NULL,
    "promotionId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "salePrice" INTEGER NOT NULL,
    "quota" INTEGER NOT NULL,
    "sold" INTEGER NOT NULL DEFAULT 0,
    "perUserLimit" INTEGER NOT NULL DEFAULT 3,

    CONSTRAINT "FlashSaleItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "FlashSaleItem_quota_check" CHECK ("quota" > 0 AND "sold" >= 0 AND "sold" <= "quota"),
    CONSTRAINT "FlashSaleItem_price_check" CHECK ("salePrice" > 0 AND "perUserLimit" > 0)
);

-- CreateTable PromotionRedemption
CREATE TABLE "PromotionRedemption" (
    "id" SERIAL NOT NULL,
    "promotionId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "orderId" INTEGER,
    "paymentIntentId" INTEGER,
    "flashSaleItemId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "discountAmount" INTEGER NOT NULL DEFAULT 0,
    "status" "RedemptionStatus" NOT NULL DEFAULT 'USED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PromotionRedemption_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FlashSaleItem_promotionId_skuId_key" ON "FlashSaleItem"("promotionId", "skuId");
CREATE INDEX "FlashSaleItem_skuId_idx" ON "FlashSaleItem"("skuId");
CREATE INDEX "PromotionRedemption_promotionId_userId_status_idx" ON "PromotionRedemption"("promotionId", "userId", "status");
CREATE INDEX "PromotionRedemption_flashSaleItemId_userId_status_idx" ON "PromotionRedemption"("flashSaleItemId", "userId", "status");
CREATE INDEX "PromotionRedemption_orderId_idx" ON "PromotionRedemption"("orderId");
CREATE INDEX "PromotionRedemption_paymentIntentId_idx" ON "PromotionRedemption"("paymentIntentId");

-- AddForeignKey
ALTER TABLE "FlashSaleItem" ADD CONSTRAINT "FlashSaleItem_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "FlashSaleItem" ADD CONSTRAINT "FlashSaleItem_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PromotionRedemption" ADD CONSTRAINT "PromotionRedemption_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Backfill tổng tiền cho đơn cũ từ snapshot (giá đã giảm + tiền giảm ghi trên dòng).
UPDATE "Order" o SET
  "itemsSubtotal"   = s.original,
  "productDiscount" = s.discount,
  "totalAmount"     = s.net
FROM (
  SELECT "orderId",
         ROUND(SUM("price" * "quantity" + "discountAmount"))::INTEGER AS original,
         ROUND(SUM("discountAmount"))::INTEGER AS discount,
         ROUND(SUM("price" * "quantity"))::INTEGER AS net
  FROM "ProductSKUSnapshot"
  GROUP BY "orderId"
) s
WHERE s."orderId" = o."id";
