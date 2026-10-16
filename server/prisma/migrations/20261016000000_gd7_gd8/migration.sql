-- GĐ7 khách hàng, nội dung, đo hiệu quả. Chỉ thêm, không đổi/xóa dữ liệu cũ.

-- 7.5 / 7.6 bài đăng
ALTER TABLE "SellerPost" ADD COLUMN "publishAt" TIMESTAMP(3);
ALTER TABLE "SellerPost" ADD COLUMN "publishedAt" TIMESTAMP(3);
ALTER TABLE "SellerPost" ADD COLUMN "productIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "SellerPost" ADD COLUMN "clickCount" INTEGER NOT NULL DEFAULT 0;
CREATE INDEX "SellerPost_publishAt_idx" ON "SellerPost"("publishAt");
-- Bài cũ coi như đã đăng; sản phẩm đính kèm cũ thành phần tử đầu của danh sách
UPDATE "SellerPost" SET "publishedAt" = "createdAt";
UPDATE "SellerPost" SET "productIds" = ARRAY["productId"] WHERE "productId" IS NOT NULL;

CREATE TABLE "SellerPostLike" (
    "postId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SellerPostLike_pkey" PRIMARY KEY ("postId", "userId")
);
CREATE INDEX "SellerPostLike_userId_idx" ON "SellerPostLike"("userId");
ALTER TABLE "SellerPostLike" ADD CONSTRAINT "SellerPostLike_postId_fkey" FOREIGN KEY ("postId") REFERENCES "SellerPost"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 7.7 bộ sưu tập
CREATE TABLE "ShopCollection" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "productIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShopCollection_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ShopCollection_shopId_sortOrder_idx" ON "ShopCollection"("shopId", "sortOrder");

-- 7.3 gửi tin theo nhóm khách
CREATE TYPE "ShopBroadcastKind" AS ENUM ('NOTICE', 'VOUCHER');
CREATE TYPE "ShopBroadcastStatus" AS ENUM ('QUEUED', 'SENDING', 'DONE', 'FAILED');

CREATE TABLE "ShopBroadcast" (
    "id" SERIAL NOT NULL,
    "shopId" INTEGER NOT NULL,
    "segment" TEXT NOT NULL,
    "kind" "ShopBroadcastKind" NOT NULL,
    "promotionId" INTEGER,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "ShopBroadcastStatus" NOT NULL DEFAULT 'QUEUED',
    "recipientCount" INTEGER NOT NULL DEFAULT 0,
    "sentCount" INTEGER NOT NULL DEFAULT 0,
    "skippedCount" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    CONSTRAINT "ShopBroadcast_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ShopBroadcast_shopId_createdAt_idx" ON "ShopBroadcast"("shopId", "createdAt");

CREATE TABLE "ShopBroadcastRecipient" (
    "broadcastId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopBroadcastRecipient_pkey" PRIMARY KEY ("broadcastId", "userId")
);
CREATE INDEX "ShopBroadcastRecipient_userId_createdAt_idx" ON "ShopBroadcastRecipient"("userId", "createdAt");
ALTER TABLE "ShopBroadcastRecipient" ADD CONSTRAINT "ShopBroadcastRecipient_broadcastId_fkey" FOREIGN KEY ("broadcastId") REFERENCES "ShopBroadcast"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 7.6 / 7.8 đơn hàng, giỏ, lượt xem
ALTER TABLE "Order" ADD COLUMN "refPostId" INTEGER;
ALTER TABLE "Order" ADD COLUMN "promotionIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
CREATE INDEX "Order_refPostId_idx" ON "Order"("refPostId");
ALTER TABLE "CartItem" ADD COLUMN "refPostId" INTEGER;
ALTER TABLE "ProductView" ADD COLUMN "cartAdds" INTEGER NOT NULL DEFAULT 0;

-- GĐ8 trả hàng một phần
CREATE TYPE "ReturnStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'SHIPPING_BACK', 'RECEIVED', 'REFUNDED', 'DISPUTED', 'CANCELLED');
CREATE TYPE "ReturnReason" AS ENUM ('DAMAGED', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'MISSING_PART', 'CHANGED_MIND', 'OTHER');
CREATE TYPE "ReturnDisposition" AS ENUM ('PENDING', 'RESTOCK', 'DISCARD');

CREATE TABLE "ReturnRequest" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "buyerId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "status" "ReturnStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" "ReturnReason" NOT NULL,
    "note" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "refundAmount" INTEGER NOT NULL DEFAULT 0,
    "sellerNote" TEXT,
    "returnTrackingCode" TEXT,
    "disputeNote" TEXT,
    "resolution" TEXT,
    "resolvedById" INTEGER,
    "deadlineAt" TIMESTAMP(3) NOT NULL,
    "approvedAt" TIMESTAMP(3),
    "receivedAt" TIMESTAMP(3),
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ReturnRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ReturnRequest_shopId_status_idx" ON "ReturnRequest"("shopId", "status");
CREATE INDEX "ReturnRequest_orderId_idx" ON "ReturnRequest"("orderId");
CREATE INDEX "ReturnRequest_buyerId_createdAt_idx" ON "ReturnRequest"("buyerId", "createdAt");

CREATE TABLE "ReturnItem" (
    "id" SERIAL NOT NULL,
    "returnId" INTEGER NOT NULL,
    "snapshotId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refund" INTEGER NOT NULL,
    "disposition" "ReturnDisposition" NOT NULL DEFAULT 'PENDING',
    CONSTRAINT "ReturnItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ReturnItem_returnId_idx" ON "ReturnItem"("returnId");
CREATE INDEX "ReturnItem_snapshotId_idx" ON "ReturnItem"("snapshotId");
ALTER TABLE "ReturnItem" ADD CONSTRAINT "ReturnItem_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "ReturnRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "RefundRecord" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "returnId" INTEGER,
    "amount" INTEGER NOT NULL,
    "method" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RefundRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RefundRecord_orderId_idx" ON "RefundRecord"("orderId");
ALTER TABLE "RefundRecord" ADD CONSTRAINT "RefundRecord_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "ReturnRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;
