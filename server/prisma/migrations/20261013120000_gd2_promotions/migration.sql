-- GĐ2: bộ máy khuyến mãi (voucher mới, combo, flash sale có suất, lượt dùng) và tổng tiền trên đơn.
-- Viết tay; chỉ thêm cột/bảng, không xóa dữ liệu. Đơn cũ được tính lại tổng tiền từ snapshot.

-- AlterEnum
ALTER TYPE "PromotionType" ADD VALUE IF NOT EXISTS 'COMBO';

-- CreateEnum
DO $$ BEGIN CREATE TYPE "PromotionDiscountType" AS ENUM ('PERCENT', 'AMOUNT', 'FREESHIP'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE "PromotionAudience" AS ENUM ('ALL', 'FOLLOWERS', 'NEW_BUYERS', 'RETURNING'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE "ComboType" AS ENUM ('BUY_X_GET_Y', 'MULTI_BUY', 'BUNDLE_PRICE'); EXCEPTION WHEN duplicate_object THEN null; END $$;
DO $$ BEGIN CREATE TYPE "RedemptionStatus" AS ENUM ('RESERVED', 'USED', 'RELEASED'); EXCEPTION WHEN duplicate_object THEN null; END $$;

-- AlterTable Promotion
ALTER TABLE "Promotion" ALTER COLUMN "discountPercent" SET DEFAULT 0;
ALTER TABLE "Promotion"
  ADD COLUMN IF NOT EXISTS "discountType" "PromotionDiscountType" NOT NULL DEFAULT 'PERCENT',
  ADD COLUMN IF NOT EXISTS "discountAmount" INTEGER,
  ADD COLUMN IF NOT EXISTS "maxDiscount" INTEGER,
  ADD COLUMN IF NOT EXISTS "minOrderValue" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "perUserLimit" INTEGER,
  ADD COLUMN IF NOT EXISTS "audience" "PromotionAudience" NOT NULL DEFAULT 'ALL',
  ADD COLUMN IF NOT EXISTS "comboType" "ComboType",
  ADD COLUMN IF NOT EXISTS "comboBuyQty" INTEGER,
  ADD COLUMN IF NOT EXISTS "comboGetQty" INTEGER,
  ADD COLUMN IF NOT EXISTS "comboPercent" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "comboPrice" INTEGER;

-- AlterTable Order
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "itemsSubtotal" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "productDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "comboDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "voucherDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "shippingFee" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "shippingDiscount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "totalAmount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable PaymentIntent
ALTER TABLE "PaymentIntent" ADD COLUMN IF NOT EXISTS "pricing" JSONB;

-- CreateTable FlashSaleItem
CREATE TABLE IF NOT EXISTS "FlashSaleItem" (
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
CREATE TABLE IF NOT EXISTS "PromotionRedemption" (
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
CREATE UNIQUE INDEX IF NOT EXISTS "FlashSaleItem_promotionId_skuId_key" ON "FlashSaleItem"("promotionId", "skuId");
CREATE INDEX IF NOT EXISTS "FlashSaleItem_skuId_idx" ON "FlashSaleItem"("skuId");
CREATE INDEX IF NOT EXISTS "PromotionRedemption_promotionId_userId_status_idx" ON "PromotionRedemption"("promotionId", "userId", "status");
CREATE INDEX IF NOT EXISTS "PromotionRedemption_flashSaleItemId_userId_status_idx" ON "PromotionRedemption"("flashSaleItemId", "userId", "status");
CREATE INDEX IF NOT EXISTS "PromotionRedemption_orderId_idx" ON "PromotionRedemption"("orderId");
CREATE INDEX IF NOT EXISTS "PromotionRedemption_paymentIntentId_idx" ON "PromotionRedemption"("paymentIntentId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "FlashSaleItem" ADD CONSTRAINT "FlashSaleItem_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
DO $$ BEGIN
  ALTER TABLE "FlashSaleItem" ADD CONSTRAINT "FlashSaleItem_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
DO $$ BEGIN
  ALTER TABLE "PromotionRedemption" ADD CONSTRAINT "PromotionRedemption_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN null;
END $$;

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
