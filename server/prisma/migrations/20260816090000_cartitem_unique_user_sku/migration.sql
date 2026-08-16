-- Cleanup duplicate cart items before adding unique constraint (keep the latest)
DELETE FROM "CartItem" a
USING "CartItem" b
WHERE a."userId" = b."userId" AND a."skuId" = b."skuId" AND a.id < b.id;

-- Sync drift: Product.sku was added with DEFAULT '' but schema has no default
ALTER TABLE "Product" ALTER COLUMN "sku" DROP DEFAULT;

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_userId_skuId_key" ON "CartItem"("userId", "skuId");
