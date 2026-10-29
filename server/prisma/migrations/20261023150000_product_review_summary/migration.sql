-- Tóm tắt đánh giá sản phẩm do AI viết (một dòng mỗi sản phẩm).
CREATE TABLE "ProductReviewSummary" (
    "productId" INTEGER NOT NULL,
    "reviewCount" INTEGER NOT NULL,
    "averageRating" DOUBLE PRECISION NOT NULL,
    "summary" TEXT NOT NULL,
    "pros" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "model" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductReviewSummary_pkey" PRIMARY KEY ("productId")
);

ALTER TABLE "ProductReviewSummary" ADD CONSTRAINT "ProductReviewSummary_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
