-- GĐ5 Catalog quy mô lớn: nháp/hẹn giờ + phiên bản nội dung (5.6), tự ẩn khi hết (5.8),
-- thuộc tính theo danh mục (5.5), báo khi có hàng (5.9). Chỉ thêm, không đổi/xóa dữ liệu cũ.

-- 5.6
ALTER TABLE "Product" ADD COLUMN "isDraft" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN "publishAt" TIMESTAMP(3);
ALTER TABLE "Product" ADD COLUMN "contentVersion" INTEGER NOT NULL DEFAULT 1;
CREATE INDEX "Product_isDraft_publishAt_idx" ON "Product"("isDraft", "publishAt");

-- 5.8
ALTER TABLE "ShopSetting" ADD COLUMN "autoHideOutOfStock" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN "autoHidden" BOOLEAN NOT NULL DEFAULT false;

-- 5.5
CREATE TYPE "AttributeType" AS ENUM ('TEXT', 'NUMBER', 'SELECT', 'BOOLEAN');

CREATE TABLE "CategoryAttribute" (
    "id" SERIAL NOT NULL,
    "categoryId" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "AttributeType" NOT NULL,
    "options" JSONB,
    "unit" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "filterable" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CategoryAttribute_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CategoryAttribute_categoryId_code_key" ON "CategoryAttribute"("categoryId", "code");
ALTER TABLE "CategoryAttribute" ADD CONSTRAINT "CategoryAttribute_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ProductAttributeValue" (
    "productId" INTEGER NOT NULL,
    "attributeId" INTEGER NOT NULL,
    "valueText" TEXT,
    "valueNumber" DOUBLE PRECISION,
    "valueOption" TEXT,
    "valueBool" BOOLEAN,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductAttributeValue_pkey" PRIMARY KEY ("productId", "attributeId")
);
CREATE INDEX "ProductAttributeValue_attributeId_valueOption_idx" ON "ProductAttributeValue"("attributeId", "valueOption");
CREATE INDEX "ProductAttributeValue_attributeId_valueNumber_idx" ON "ProductAttributeValue"("attributeId", "valueNumber");
ALTER TABLE "ProductAttributeValue" ADD CONSTRAINT "ProductAttributeValue_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProductAttributeValue" ADD CONSTRAINT "ProductAttributeValue_attributeId_fkey" FOREIGN KEY ("attributeId") REFERENCES "CategoryAttribute"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 5.9
CREATE TABLE "StockSubscription" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "notifiedAt" TIMESTAMP(3),
    CONSTRAINT "StockSubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "StockSubscription_userId_skuId_key" ON "StockSubscription"("userId", "skuId");
CREATE INDEX "StockSubscription_skuId_notifiedAt_idx" ON "StockSubscription"("skuId", "notifiedAt");
ALTER TABLE "StockSubscription" ADD CONSTRAINT "StockSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "StockSubscription" ADD CONSTRAINT "StockSubscription_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
