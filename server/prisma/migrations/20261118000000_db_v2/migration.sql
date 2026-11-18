-- DB v2 (31 model). Migration viết tay: dữ liệu cũ chuyển sang bảng mới.
-- Toàn bộ schema cũ được GIỮ NGUYÊN trong schema "v1_backup" (không xóa gì). Kiểm tra xong có thể bỏ bằng:
--   DROP SCHEMA v1_backup CASCADE,
-- Xem docs/DB_V2.md mục 5.

-- Chạy trọn trong một transaction: lỗi ở bất kỳ bước nào thì DB giữ nguyên như trước.
BEGIN;

ALTER SCHEMA "public" RENAME TO "v1_backup";
CREATE SCHEMA "public";
ALTER TABLE "v1_backup"."_prisma_migrations" SET SCHEMA "public";
SET search_path TO "public";


-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'SELLER', 'BUYER');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'BLOCKED');

-- CreateEnum
CREATE TYPE "SellerApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "VerificationCodeType" AS ENUM ('REGISTER', 'PASSWORD_RESET', 'LOGIN_OTP');

-- CreateEnum
CREATE TYPE "ModerationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "InventoryMovementType" AS ENUM ('INITIAL', 'IMPORT', 'ADJUST', 'SALE', 'RESERVE', 'RELEASE', 'CANCEL_RESTOCK', 'RETURN_RESTOCK');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING_CONFIRMATION', 'PENDING_PICKUP', 'PENDING_DELIVERY', 'DELIVERED', 'RETURNED', 'CANCELLED', 'DELIVERY_FAILED');

-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('BUYER', 'SELLER', 'ADMIN', 'SYSTEM', 'COURIER');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('COD', 'VIETQR', 'VNPAY');

-- CreateEnum
CREATE TYPE "PaymentIntentStatus" AS ENUM ('PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REFUND_REQUIRED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "ShippingProviderCode" AS ENUM ('SELF', 'SIM');

-- CreateEnum
CREATE TYPE "ShipmentStatus" AS ENUM ('CREATED', 'PICKING', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PromotionType" AS ENUM ('VOUCHER', 'DISCOUNT', 'FLASH_SALE', 'COMBO');

-- CreateEnum
CREATE TYPE "PromotionDiscountType" AS ENUM ('PERCENT', 'AMOUNT', 'FREESHIP');

-- CreateEnum
CREATE TYPE "RedemptionStatus" AS ENUM ('RESERVED', 'USED', 'RELEASED');

-- CreateEnum
CREATE TYPE "WalletTransactionType" AS ENUM ('OPENING', 'REVENUE', 'REFUND', 'WITHDRAW', 'WITHDRAW_REVERSAL');

-- CreateEnum
CREATE TYPE "WithdrawalStatus" AS ENUM ('PENDING', 'APPROVED', 'PAID', 'FAILED', 'REJECTED');

-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('ORDER', 'WALLET', 'REVIEW', 'PROMOTION', 'PRODUCT', 'SYSTEM', 'FOLLOW');

-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'UPCOMING', 'RUNNING', 'ENDED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CampaignRegistrationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReturnStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'SHIPPING_BACK', 'RECEIVED', 'REFUNDED', 'DISPUTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ReturnReason" AS ENUM ('DAMAGED', 'WRONG_ITEM', 'NOT_AS_DESCRIBED', 'MISSING_PART', 'CHANGED_MIND', 'NOT_RECEIVED', 'OTHER');

-- CreateEnum
CREATE TYPE "ReturnDisposition" AS ENUM ('PENDING', 'RESTOCK', 'DISCARD');

-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('QUEUED', 'RUNNING', 'SUCCEEDED', 'DEAD');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "avatar" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'BUYER',
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "googleId" TEXT,
    "wishlistProductIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "addresses" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shop" (
    "id" SERIAL NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "logo" TEXT,
    "banner" TEXT,
    "description" TEXT,
    "citizenId" TEXT,
    "pickupAddress" TEXT,
    "pickupProvinceCode" TEXT,
    "applicationStatus" "SellerApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "applicationNote" TEXT,
    "autoReplyMessage" TEXT,
    "payoutBank" TEXT,
    "payoutAccount" TEXT,
    "payoutHolder" TEXT,
    "vacationMode" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationCode" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "type" "VerificationCodeType" NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VerificationCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RefreshToken" (
    "token" TEXT NOT NULL,
    "userId" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RefreshToken_pkey" PRIMARY KEY ("token")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" INTEGER,
    "attributes" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brand" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "logo" TEXT NOT NULL,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" SERIAL NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "brandId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "categoryIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "variants" JSONB NOT NULL DEFAULT '[]',
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "isPublic" BOOLEAN NOT NULL DEFAULT true,
    "moderationStatus" "ModerationStatus" NOT NULL DEFAULT 'PENDING',
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SKU" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "value" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "stock" INTEGER NOT NULL,
    "image" TEXT,
    "optionIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SKU_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryMovement" (
    "id" SERIAL NOT NULL,
    "skuId" INTEGER NOT NULL,
    "type" "InventoryMovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refType" TEXT,
    "refId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CartItem" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lockedPaymentIntentId" INTEGER,

    CONSTRAINT "CartItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_CONFIRMATION',
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'COD',
    "paymentIntentId" INTEGER,
    "checkoutKey" TEXT,
    "shippingName" TEXT NOT NULL,
    "shippingPhone" TEXT NOT NULL,
    "shippingAddress" TEXT NOT NULL,
    "shippingProvinceCode" TEXT,
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "shippingFee" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "carrier" "ShippingProviderCode",
    "trackingCode" TEXT,
    "shipmentStatus" "ShipmentStatus",
    "shipmentEvents" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "productName" TEXT NOT NULL,
    "skuValue" TEXT NOT NULL,
    "image" TEXT,
    "price" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lineTotal" INTEGER NOT NULL,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderHistory" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "actor" "ActorType" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentIntent" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentIntentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" INTEGER NOT NULL,
    "checkout" JSONB NOT NULL,
    "providerRef" TEXT,
    "checkoutUrl" TEXT,
    "transferContent" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentIntent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Promotion" (
    "id" SERIAL NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "type" "PromotionType" NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "startAt" TIMESTAMP(3),
    "endAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "discountType" "PromotionDiscountType" NOT NULL DEFAULT 'PERCENT',
    "discountValue" INTEGER NOT NULL DEFAULT 0,
    "maxDiscount" INTEGER,
    "minOrderValue" INTEGER NOT NULL DEFAULT 0,
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "perUserLimit" INTEGER,
    "productIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "combo" JSONB,
    "campaignId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Promotion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FlashSaleItem" (
    "id" SERIAL NOT NULL,
    "promotionId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "salePrice" INTEGER NOT NULL,
    "quota" INTEGER NOT NULL,
    "sold" INTEGER NOT NULL DEFAULT 0,
    "perUserLimit" INTEGER NOT NULL DEFAULT 3,

    CONSTRAINT "FlashSaleItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PromotionRedemption" (
    "id" SERIAL NOT NULL,
    "promotionId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "orderId" INTEGER,
    "paymentIntentId" INTEGER,
    "flashSaleItemId" INTEGER,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "status" "RedemptionStatus" NOT NULL DEFAULT 'USED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PromotionRedemption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" SERIAL NOT NULL,
    "productId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "content" TEXT NOT NULL,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "reply" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Wallet" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "balance" BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT "Wallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletTransaction" (
    "id" SERIAL NOT NULL,
    "walletId" INTEGER NOT NULL,
    "type" "WalletTransactionType" NOT NULL,
    "amount" BIGINT NOT NULL,
    "balanceAfter" BIGINT NOT NULL,
    "refType" TEXT,
    "refId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WithdrawalRequest" (
    "id" SERIAL NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "amount" BIGINT NOT NULL,
    "bankName" TEXT NOT NULL,
    "bankAccount" TEXT NOT NULL,
    "bankHolder" TEXT NOT NULL,
    "status" "WithdrawalStatus" NOT NULL DEFAULT 'PENDING',
    "bankReference" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WithdrawalRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Conversation" (
    "id" SERIAL NOT NULL,
    "buyerId" INTEGER NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "lastMessageAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Message" (
    "id" SERIAL NOT NULL,
    "conversationId" INTEGER NOT NULL,
    "senderId" INTEGER NOT NULL,
    "content" TEXT NOT NULL DEFAULT '',
    "attachment" JSONB,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "type" "NotificationType" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "link" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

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
    "content" TEXT NOT NULL,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "productIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "likedUserIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SellerPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "bannerUrl" TEXT,
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "registerEndAt" TIMESTAMP(3) NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "minDiscountPercent" INTEGER NOT NULL DEFAULT 0,
    "perUserLimit" INTEGER NOT NULL DEFAULT 3,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CampaignRegistration" (
    "id" SERIAL NOT NULL,
    "campaignId" INTEGER NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "campaignPrice" INTEGER NOT NULL,
    "quota" INTEGER NOT NULL,
    "status" "CampaignRegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "promotionId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CampaignRegistration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReturnRequest" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "buyerId" INTEGER NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "status" "ReturnStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" "ReturnReason" NOT NULL,
    "note" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "refundAmount" INTEGER NOT NULL DEFAULT 0,
    "returnTrackingCode" TEXT,
    "disputeNote" TEXT,
    "resolution" TEXT,
    "refundRef" TEXT,
    "refundedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReturnRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReturnItem" (
    "id" SERIAL NOT NULL,
    "returnId" INTEGER NOT NULL,
    "orderItemId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "refund" INTEGER NOT NULL,
    "disposition" "ReturnDisposition" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "ReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BackgroundJob" (
    "id" SERIAL NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL DEFAULT '{}',
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "runAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "lockedBy" TEXT,
    "lockedUntil" TIMESTAMP(3),
    "lastError" TEXT,
    "dedupeKey" TEXT,
    "finishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BackgroundJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");

-- CreateIndex
CREATE UNIQUE INDEX "Shop_sellerId_key" ON "Shop"("sellerId");

-- CreateIndex
CREATE INDEX "Shop_applicationStatus_idx" ON "Shop"("applicationStatus");

-- CreateIndex
CREATE INDEX "VerificationCode_email_code_type_idx" ON "VerificationCode"("email", "code", "type");

-- CreateIndex
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");

-- CreateIndex
CREATE INDEX "Product_sellerId_deletedAt_idx" ON "Product"("sellerId", "deletedAt");

-- CreateIndex
CREATE INDEX "Product_isPublic_moderationStatus_deletedAt_idx" ON "Product"("isPublic", "moderationStatus", "deletedAt");

-- CreateIndex
CREATE INDEX "Product_categoryIds_idx" ON "Product" USING GIN ("categoryIds");

-- CreateIndex
CREATE INDEX "SKU_productId_idx" ON "SKU"("productId");

-- CreateIndex
CREATE INDEX "InventoryMovement_skuId_createdAt_idx" ON "InventoryMovement"("skuId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryMovement_type_refType_refId_skuId_key" ON "InventoryMovement"("type", "refType", "refId", "skuId");

-- CreateIndex
CREATE INDEX "CartItem_lockedPaymentIntentId_idx" ON "CartItem"("lockedPaymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_userId_skuId_key" ON "CartItem"("userId", "skuId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_trackingCode_key" ON "Order"("trackingCode");

-- CreateIndex
CREATE INDEX "Order_userId_createdAt_idx" ON "Order"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Order_sellerId_status_createdAt_idx" ON "Order"("sellerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_status_createdAt_idx" ON "Order"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Order_paymentIntentId_idx" ON "Order"("paymentIntentId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_userId_checkoutKey_sellerId_key" ON "Order"("userId", "checkoutKey", "sellerId");

-- CreateIndex
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");

-- CreateIndex
CREATE INDEX "OrderHistory_orderId_createdAt_idx" ON "OrderHistory"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "OrderHistory_status_actor_createdAt_idx" ON "OrderHistory"("status", "actor", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentIntent_providerRef_key" ON "PaymentIntent"("providerRef");

-- CreateIndex
CREATE INDEX "PaymentIntent_userId_status_idx" ON "PaymentIntent"("userId", "status");

-- CreateIndex
CREATE INDEX "PaymentIntent_status_expiresAt_idx" ON "PaymentIntent"("status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Promotion_code_key" ON "Promotion"("code");

-- CreateIndex
CREATE INDEX "Promotion_sellerId_type_isActive_idx" ON "Promotion"("sellerId", "type", "isActive");

-- CreateIndex
CREATE INDEX "Promotion_campaignId_idx" ON "Promotion"("campaignId");

-- CreateIndex
CREATE INDEX "Promotion_productIds_idx" ON "Promotion" USING GIN ("productIds");

-- CreateIndex
CREATE INDEX "FlashSaleItem_skuId_idx" ON "FlashSaleItem"("skuId");

-- CreateIndex
CREATE UNIQUE INDEX "FlashSaleItem_promotionId_skuId_key" ON "FlashSaleItem"("promotionId", "skuId");

-- CreateIndex
CREATE INDEX "PromotionRedemption_promotionId_userId_status_idx" ON "PromotionRedemption"("promotionId", "userId", "status");

-- CreateIndex
CREATE INDEX "PromotionRedemption_flashSaleItemId_userId_status_idx" ON "PromotionRedemption"("flashSaleItemId", "userId", "status");

-- CreateIndex
CREATE INDEX "PromotionRedemption_orderId_idx" ON "PromotionRedemption"("orderId");

-- CreateIndex
CREATE INDEX "PromotionRedemption_paymentIntentId_idx" ON "PromotionRedemption"("paymentIntentId");

-- CreateIndex
CREATE INDEX "Review_productId_createdAt_idx" ON "Review"("productId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Wallet_userId_key" ON "Wallet"("userId");

-- CreateIndex
CREATE INDEX "WalletTransaction_walletId_createdAt_idx" ON "WalletTransaction"("walletId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WalletTransaction_type_refType_refId_key" ON "WalletTransaction"("type", "refType", "refId");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_status_createdAt_idx" ON "WithdrawalRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "WithdrawalRequest_sellerId_createdAt_idx" ON "WithdrawalRequest"("sellerId", "createdAt");

-- CreateIndex
CREATE INDEX "Conversation_sellerId_lastMessageAt_idx" ON "Conversation"("sellerId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "Conversation_buyerId_lastMessageAt_idx" ON "Conversation"("buyerId", "lastMessageAt");

-- CreateIndex
CREATE UNIQUE INDEX "Conversation_buyerId_sellerId_key" ON "Conversation"("buyerId", "sellerId");

-- CreateIndex
CREATE INDEX "Message_conversationId_createdAt_idx" ON "Message"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "Message_conversationId_readAt_idx" ON "Message"("conversationId", "readAt");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "SellerFollow_sellerId_idx" ON "SellerFollow"("sellerId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerFollow_followerId_sellerId_key" ON "SellerFollow"("followerId", "sellerId");

-- CreateIndex
CREATE INDEX "SellerPost_sellerId_createdAt_idx" ON "SellerPost"("sellerId", "createdAt");

-- CreateIndex
CREATE INDEX "SellerPost_createdAt_idx" ON "SellerPost"("createdAt");

-- CreateIndex
CREATE INDEX "Campaign_status_startAt_idx" ON "Campaign"("status", "startAt");

-- CreateIndex
CREATE INDEX "Campaign_slug_status_idx" ON "Campaign"("slug", "status");

-- CreateIndex
CREATE INDEX "CampaignRegistration_campaignId_status_idx" ON "CampaignRegistration"("campaignId", "status");

-- CreateIndex
CREATE INDEX "CampaignRegistration_sellerId_status_idx" ON "CampaignRegistration"("sellerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CampaignRegistration_campaignId_skuId_key" ON "CampaignRegistration"("campaignId", "skuId");

-- CreateIndex
CREATE INDEX "ReturnRequest_sellerId_status_idx" ON "ReturnRequest"("sellerId", "status");

-- CreateIndex
CREATE INDEX "ReturnRequest_buyerId_createdAt_idx" ON "ReturnRequest"("buyerId", "createdAt");

-- CreateIndex
CREATE INDEX "ReturnRequest_orderId_idx" ON "ReturnRequest"("orderId");

-- CreateIndex
CREATE INDEX "ReturnItem_returnId_idx" ON "ReturnItem"("returnId");

-- CreateIndex
CREATE INDEX "ReturnItem_orderItemId_idx" ON "ReturnItem"("orderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "BackgroundJob_dedupeKey_key" ON "BackgroundJob"("dedupeKey");

-- CreateIndex
CREATE INDEX "BackgroundJob_status_runAt_idx" ON "BackgroundJob"("status", "runAt");

-- CreateIndex
CREATE INDEX "BackgroundJob_type_status_idx" ON "BackgroundJob"("type", "status");


-- ═════════════════════════ CHUYỂN DỮ LIỆU v1 (schema "v1_backup") → v2 ("public") ═════════════════════════
-- Enum v1 nằm ở v1_backup, mọi cột enum ép qua ::text rồi sang enum mới.

-- ── Tài khoản ──
INSERT INTO "User" (id, email, password, name, phone, avatar, role, status, "googleId", "wishlistProductIds", addresses, "createdAt", "updatedAt")
SELECT u.id, u.email, u.password, u.name, u."phoneNumber", u.avatar,
       CASE WHEN u."parentSellerId" IS NOT NULL THEN 'BUYER'
            WHEN r.name IN ('ADMIN','SELLER') THEN r.name ELSE 'BUYER' END::"UserRole",
       -- Tài khoản phụ của shop (bỏ ở v2) và tài khoản đã xóa mềm → khóa
       CASE WHEN u."parentSellerId" IS NOT NULL OR u."deletedAt" IS NOT NULL THEN 'BLOCKED'
            ELSE u.status::text END::"UserStatus",
       u."googleId", COALESCE(u."wishlistProductIds", '{}'), COALESCE(u.addresses, '[]'::jsonb), u."createdAt", u."updatedAt"
FROM v1_backup."User" u JOIN v1_backup."Role" r ON r.id = u."roleId";

INSERT INTO "Shop" ("sellerId", name, logo, banner, description, "citizenId", "pickupAddress", "pickupProvinceCode",
                    "applicationStatus", "applicationNote", "autoReplyMessage", "payoutBank", "payoutAccount", "payoutHolder",
                    "vacationMode", "createdAt", "updatedAt")
SELECT u.id, COALESCE(NULLIF(trim(u."shopName"), ''), u.name), ss.logo, ss.banner, ss.description, u."citizenId",
       COALESCE(ss."pickupAddress", u.address), ss."pickupProvinceCode",
       COALESCE(u."sellerApplicationStatus"::text, 'APPROVED')::"SellerApplicationStatus", u."sellerApplicationNote",
       CASE WHEN u."autoReplyEnabled" THEN u."autoReplyMessage" END,
       ss."payoutBankName", ss."payoutAccountNumber", ss."payoutAccountHolder",
       COALESCE(ss."vacationMode", false), COALESCE(u."sellerAppliedAt", u."createdAt"), now()
FROM v1_backup."User" u
JOIN v1_backup."Role" r ON r.id = u."roleId"
LEFT JOIN v1_backup."ShopSetting" ss ON ss."sellerId" = u.id
WHERE u."parentSellerId" IS NULL AND (r.name = 'SELLER' OR u."sellerApplicationStatus" IS NOT NULL);

INSERT INTO "RefreshToken" (token, "userId", "expiresAt")
SELECT token, "userId", "expiresAt" FROM v1_backup."RefreshToken";

INSERT INTO "VerificationCode" (id, email, code, type, "expiresAt", "createdAt")
SELECT id, email, code, type::text::"VerificationCodeType", "expiresAt", "createdAt" FROM v1_backup."VerificationCode";

-- ── Danh mục / thương hiệu (lấy bản dịch tiếng Việt, không có thì bản đầu tiên) ──
INSERT INTO "Brand" (id, name, logo)
SELECT b.id,
       COALESCE((SELECT t.name FROM v1_backup."BrandTranslation" t LEFT JOIN v1_backup."Language" l ON l.id = t."languageId"
                  WHERE t."brandId" = b.id ORDER BY (t."deletedAt" IS NULL) DESC, (l.code = 'vi') DESC NULLS LAST, t.id LIMIT 1),
                'Thương hiệu #' || b.id),
       b.logo
FROM v1_backup."Brand" b;

INSERT INTO "Category" (id, name, "parentId", attributes)
SELECT c.id,
       COALESCE((SELECT t.name FROM v1_backup."CategoryTranslation" t LEFT JOIN v1_backup."Language" l ON l.id = t."languageId"
                  WHERE t."categoryId" = c.id ORDER BY (t."deletedAt" IS NULL) DESC, (l.code = 'vi') DESC NULLS LAST, t.id LIMIT 1),
                'Danh mục #' || c.id),
       c."parentCategoryId",
       COALESCE((SELECT jsonb_agg(jsonb_build_object(
                    'code', a.code, 'name', a.name, 'type', a.type::text,
                    'options', CASE WHEN jsonb_typeof(a.options) = 'array' THEN a.options ELSE '[]'::jsonb END,
                    'unit', a.unit, 'required', a.required, 'filterable', a.filterable)
                  ORDER BY a."sortOrder", a.id)
                 FROM v1_backup."CategoryAttribute" a WHERE a."categoryId" = c.id AND a."deletedAt" IS NULL), '[]'::jsonb)
FROM v1_backup."Category" c;

-- ── Sản phẩm ──
-- Không có người tạo → gán cho admin đầu tiên, ẩn và xóa mềm (không mất dữ liệu nhưng không hiện trên sàn).
INSERT INTO "Product" (id, "sellerId", "brandId", name, description, "categoryIds", variants, attributes, "isPublic",
                       "moderationStatus", "deletedAt", "createdAt", "updatedAt")
SELECT p.id,
       COALESCE(p."createdById", (SELECT min(u.id) FROM "User" u WHERE u.role = 'ADMIN')),
       p."brandId", t.name, COALESCE(t.description, ''),
       COALESCE(p."categoryIds", '{}'), COALESCE(p.variants, '[]'::jsonb),
       COALESCE((SELECT jsonb_object_agg(a.code, COALESCE(to_jsonb(v."valueOption"), to_jsonb(v."valueText"),
                                                           to_jsonb(v."valueNumber"), to_jsonb(v."valueBool")))
                 FROM v1_backup."ProductAttributeValue" v JOIN v1_backup."CategoryAttribute" a ON a.id = v."attributeId"
                 WHERE v."productId" = p.id AND a."deletedAt" IS NULL
                   AND COALESCE(v."valueOption", v."valueText", v."valueNumber"::text, v."valueBool"::text) IS NOT NULL), '{}'::jsonb),
       -- Bản nháp (bỏ ở v2) → ẩn
       p."isPublic" AND NOT p."isDraft" AND p."createdById" IS NOT NULL,
       p."moderationStatus"::text::"ModerationStatus",
       CASE WHEN p."createdById" IS NULL THEN COALESCE(p."deletedAt", now()) ELSE p."deletedAt" END,
       p."createdAt", p."updatedAt"
FROM v1_backup."Product" p
CROSS JOIN LATERAL (
  SELECT COALESCE((SELECT t.name FROM v1_backup."ProductTranslation" t LEFT JOIN v1_backup."Language" l ON l.id = t."languageId"
                    WHERE t."productId" = p.id ORDER BY (t."deletedAt" IS NULL) DESC, (l.code = 'vi') DESC NULLS LAST, t.id LIMIT 1),
                  p.sku) AS name,
         (SELECT t.description FROM v1_backup."ProductTranslation" t LEFT JOIN v1_backup."Language" l ON l.id = t."languageId"
           WHERE t."productId" = p.id ORDER BY (t."deletedAt" IS NULL) DESC, (l.code = 'vi') DESC NULLS LAST, t.id LIMIT 1) AS description
) t;

-- Ảnh đầu tiên của mảng ảnh (cột jsonb có thể là mảng hoặc chuỗi)
CREATE FUNCTION pg_temp.first_image(j jsonb) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE jsonb_typeof(j) WHEN 'array' THEN NULLIF(j->>0, '') WHEN 'string' THEN NULLIF(j#>>'{}', '') END
$$;

INSERT INTO "SKU" (id, "productId", value, price, stock, image, "optionIds", "deletedAt", "createdAt", "updatedAt")
SELECT id, "productId", value, price, stock, pg_temp.first_image(images), COALESCE("optionIds", '{}'), "deletedAt", "createdAt", "updatedAt"
FROM v1_backup."SKU";

INSERT INTO "InventoryMovement" (id, "skuId", type, quantity, "refType", "refId", "createdAt")
SELECT id, "skuId", type::text::"InventoryMovementType", quantity, "referenceType", "referenceId", "createdAt"
FROM v1_backup."InventoryMovement";

INSERT INTO "Review" (id, "productId", "userId", rating, content, images, reply, "createdAt")
SELECT id, "productId", "userId", rating, content, COALESCE(images, '{}'), "replyContent", "createdAt" FROM v1_backup."Review";

-- ── Chiến dịch & khuyến mãi ──
INSERT INTO "Campaign" (id, slug, name, "bannerUrl", status, "registerEndAt", "startAt", "endAt", "minDiscountPercent", "perUserLimit", "createdAt")
SELECT id, slug, name, "bannerUrl", status::text::"CampaignStatus", "registerEndAt", "startAt", "endAt", "minDiscountPercent", "perUserLimit", "createdAt"
FROM v1_backup."Campaign";

INSERT INTO "Promotion" (id, "sellerId", type, name, code, "startAt", "endAt", "isActive", "discountType", "discountValue",
                         "maxDiscount", "minOrderValue", "maxUses", "usedCount", "perUserLimit", "productIds", combo, "campaignId",
                         "createdAt", "updatedAt")
SELECT p.id, p."createdById", p.type::text::"PromotionType", p.name,
       -- Mã của khuyến mãi đã xóa vẫn giữ (cột unique), chỉ tắt chương trình
       p.code, p."startAt", p."endAt", p."isActive" AND p."deletedAt" IS NULL,
       p."discountType"::text::"PromotionDiscountType",
       CASE WHEN p.type = 'VOUCHER' AND p."discountType"::text = 'AMOUNT' THEN COALESCE(p."discountAmount", 0)
            ELSE round(p."discountPercent")::int END,
       p."maxDiscount", p."minOrderValue", p."maxUses", p."usedCount", p."perUserLimit", COALESCE(p."productIds", '{}'),
       CASE WHEN p.type = 'COMBO' AND p."comboType" IS NOT NULL THEN jsonb_build_object(
              'type', p."comboType"::text, 'buyQty', COALESCE(p."comboBuyQty", 0), 'getQty', p."comboGetQty",
              'percent', round(p."comboPercent")::int, 'price', p."comboPrice") END,
       (SELECT s."campaignId" FROM v1_backup."CampaignSlot" s WHERE s.id = p."campaignSlotId"),
       p."createdAt", p."updatedAt"
FROM v1_backup."Promotion" p;

INSERT INTO "FlashSaleItem" (id, "promotionId", "skuId", "salePrice", quota, sold, "perUserLimit")
SELECT id, "promotionId", "skuId", "salePrice", quota, sold, "perUserLimit" FROM v1_backup."FlashSaleItem";

-- Bỏ khung giờ: mỗi (chiến dịch, SKU) giữ một đăng ký — ưu tiên APPROVED > PENDING > còn lại, rồi mới nhất.
INSERT INTO "CampaignRegistration" (id, "campaignId", "sellerId", "skuId", "campaignPrice", quota, status, "promotionId", "createdAt")
SELECT DISTINCT ON (r."campaignId", r."skuId")
       r.id, r."campaignId", r."sellerId", r."skuId", r."campaignPrice", r.quota,
       r.status::text::"CampaignRegistrationStatus", r."promotionId", r."createdAt"
FROM v1_backup."CampaignRegistration" r
ORDER BY r."campaignId", r."skuId", (r.status::text = 'APPROVED') DESC, (r.status::text = 'PENDING') DESC, r."createdAt" DESC, r.id DESC;

-- ── Thanh toán ──
INSERT INTO "PaymentIntent" (id, "userId", method, status, amount, checkout, "providerRef", "checkoutUrl", "transferContent",
                             "expiresAt", "refundedAt", "createdAt", "updatedAt")
SELECT pi.id, pi."userId",
       CASE lower(pi.provider) WHEN 'vnpay' THEN 'VNPAY' WHEN 'vietqr' THEN 'VIETQR' WHEN 'sepay' THEN 'VIETQR'
            ELSE COALESCE((SELECT o."paymentMethod"::text FROM v1_backup."Order" o WHERE o."paymentIntentId" = pi.id
                            AND o."paymentMethod"::text <> 'COD' LIMIT 1), 'VNPAY') END::"PaymentMethod",
       pi.status::text::"PaymentIntentStatus", pi.amount,
       jsonb_build_object(
         'items', COALESCE((SELECT jsonb_agg(jsonb_build_object(
                    'skuId', it."skuId", 'productName', it."productName", 'skuValue', it."skuValue",
                    'image', pg_temp.first_image(it.images), 'price', it.price, 'lineTotal', it."lineTotal",
                    'discountAmount', it."discountAmount", 'quantity', it.quantity) ORDER BY it.id)
                   FROM v1_backup."PaymentIntentItem" it WHERE it."paymentIntentId" = pi.id), '[]'::jsonb),
         'quote', pi.pricing,
         'shipping', jsonb_build_object('name', pi."shippingName", 'phone', pi."shippingPhone", 'address', pi."shippingAddress"),
         'voucherCodes', COALESCE(to_jsonb(array_remove(string_to_array(pi."voucherCode", ','), '')), '[]'::jsonb),
         'voucherPromotionId', pi."voucherPromotionId"),
       COALESCE(pi."providerPaymentId", pi."bankReference"), pi."checkoutUrl", pi."transferContent", pi."expiresAt",
       COALESCE(pi."refundedAt",
                (SELECT max(rr."paidAt") FROM v1_backup."RefundRecord" rr JOIN v1_backup."Order" o ON o.id = rr."orderId"
                  WHERE o."paymentIntentId" = pi.id AND rr."returnId" IS NULL AND rr.status = 'PAID')),
       pi."createdAt", pi."updatedAt"
FROM v1_backup."PaymentIntent" pi;

-- ── Đơn hàng (gộp Shipment) ──
INSERT INTO "Order" (id, "userId", "sellerId", status, "paymentMethod", "paymentIntentId", "checkoutKey", "shippingName", "shippingPhone",
                     "shippingAddress", "shippingProvinceCode", subtotal, discount, "shippingFee", total, carrier, "trackingCode",
                     "shipmentStatus", "shipmentEvents", "createdAt", "updatedAt")
SELECT o.id, o."userId",
       -- Đơn cũ không ghi shop → shop của dòng hàng đầu tiên
       COALESCE(o."createdById",
                (SELECT p."createdById" FROM v1_backup."ProductSKUSnapshot" s JOIN v1_backup."SKU" k ON k.id = s."skuId"
                   JOIN v1_backup."Product" p ON p.id = k."productId" WHERE s."orderId" = o.id ORDER BY s.id LIMIT 1),
                sh."shopId"),
       o.status::text::"OrderStatus", o."paymentMethod"::text::"PaymentMethod", o."paymentIntentId", o."checkoutKey",
       COALESCE(o."shippingName", ''), COALESCE(o."shippingPhone", ''), COALESCE(o."shippingAddress", ''), o."shippingProvinceCode",
       o."itemsSubtotal", o."productDiscount" + o."comboDiscount" + o."voucherDiscount",
       o."shippingFee" - o."shippingDiscount", o."totalAmount",
       sh.provider::text::"ShippingProviderCode", sh."trackingCode",
       CASE sh.status::text WHEN 'RETURNING' THEN 'FAILED' ELSE sh.status::text END::"ShipmentStatus",
       COALESCE(sh.events, '[]'::jsonb), o."createdAt", o."updatedAt"
FROM v1_backup."Order" o
LEFT JOIN v1_backup."Shipment" sh ON sh."orderId" = o.id;

INSERT INTO "OrderItem" (id, "orderId", "skuId", "productName", "skuValue", image, price, quantity, "lineTotal")
SELECT id, "orderId", "skuId", "productName", "skuValue", pg_temp.first_image(images), price, quantity, "lineTotal"
FROM v1_backup."ProductSKUSnapshot";

INSERT INTO "OrderHistory" (id, "orderId", status, actor, note, "createdAt")
SELECT id, "orderId", "newStatus"::text::"OrderStatus", "actorType"::text::"ActorType",
       NULLIF(concat_ws(' — ', NULLIF(trim(reason), ''), NULLIF(trim(note), '')), ''), "createdAt"
FROM v1_backup."OrderHistory";

INSERT INTO "PromotionRedemption" (id, "promotionId", "userId", "orderId", "paymentIntentId", "flashSaleItemId", quantity, status, "createdAt")
SELECT id, "promotionId", "userId", "orderId", "paymentIntentId", "flashSaleItemId", quantity, status::text::"RedemptionStatus", "createdAt"
FROM v1_backup."PromotionRedemption";

INSERT INTO "CartItem" (id, "userId", "skuId", quantity, "lockedPaymentIntentId")
SELECT id, "userId", "skuId", quantity, "lockedPaymentIntentId" FROM v1_backup."CartItem";

-- ── Trả hàng (gộp RefundRecord) ──
INSERT INTO "ReturnRequest" (id, "orderId", "buyerId", "sellerId", status, reason, note, images, "refundAmount", "returnTrackingCode",
                             "disputeNote", resolution, "refundRef", "refundedAt", "createdAt", "updatedAt")
SELECT r.id, r."orderId", r."buyerId", r."shopId", r.status::text::"ReturnStatus", r.reason::text::"ReturnReason", r.note,
       COALESCE(r.images, '{}'), r."refundAmount", r."returnTrackingCode",
       -- Khiếu nại của shop đánh dấu bằng tiền tố (returns.core SHOP_DISPUTE_PREFIX), ảnh khiếu nại của shop bỏ ở v2
       CASE WHEN r."disputedBy" = 'SHOP' OR (r."shopDisputeNote" IS NOT NULL AND r."disputeNote" IS NULL)
            THEN 'Shop khiếu nại: ' || COALESCE(r."shopDisputeNote", r."disputeNote", '')
            ELSE r."disputeNote" END,
       r.resolution,
       -- Đã chuyển tiền hoàn (RefundRecord PAID) ↔ v2 có refundRef
       CASE WHEN rr.id IS NOT NULL THEN COALESCE(NULLIF(trim(rr.reference), ''), 'RR-' || rr.id) END,
       COALESCE(rr."paidAt", r."refundedAt"), r."createdAt", r."updatedAt"
FROM v1_backup."ReturnRequest" r
LEFT JOIN LATERAL (
  SELECT x.id, x.reference, x."paidAt" FROM v1_backup."RefundRecord" x
   WHERE x."returnId" = r.id AND x.status = 'PAID' ORDER BY x."paidAt" DESC NULLS LAST, x.id DESC LIMIT 1
) rr ON true;

INSERT INTO "ReturnItem" (id, "returnId", "orderItemId", quantity, refund, disposition)
SELECT id, "returnId", "snapshotId", quantity, refund, disposition::text::"ReturnDisposition" FROM v1_backup."ReturnItem";

-- ── Ví ──
INSERT INTO "Wallet" (id, "userId", balance) SELECT id, "userId", balance FROM v1_backup."Wallet";

INSERT INTO "WalletTransaction" (id, "walletId", type, amount, "balanceAfter", "refType", "refId", "createdAt")
SELECT id, "walletId", type::text::"WalletTransactionType", amount, "balanceAfter", "referenceType", "referenceId", "createdAt"
FROM v1_backup."WalletTransaction";

INSERT INTO "WithdrawalRequest" (id, "sellerId", amount, "bankName", "bankAccount", "bankHolder", status, "bankReference", note, "createdAt", "updatedAt")
SELECT id, "sellerId", amount, "bankName", "bankAccount", "bankHolder", status::text::"WithdrawalStatus", "bankReference",
       COALESCE("failureReason", note), "createdAt", "updatedAt"
FROM v1_backup."WithdrawalRequest";

-- ── Chat / thông báo ──
INSERT INTO "Conversation" (id, "buyerId", "sellerId", "lastMessageAt", "createdAt")
SELECT id, "buyerId", "sellerId", "lastMessageAt", "createdAt" FROM v1_backup."Conversation";

INSERT INTO "Message" (id, "conversationId", "senderId", content, attachment, "readAt", "createdAt")
SELECT id, "conversationId", "fromUserId", content,
       NULLIF(jsonb_strip_nulls(jsonb_build_object('imageUrl', "imageUrl", 'voucherCode', "voucherCode", 'productId', "productId")), '{}'::jsonb),
       "readAt", "createdAt"
FROM v1_backup."Message";

-- Trang đích theo vai trò người nhận (giống common/utils/notification-link.ts)
INSERT INTO "Notification" (id, "userId", type, title, message, link, "isRead", "createdAt")
SELECT n.id, n."userId", n.type::text::"NotificationType", n.title, n.message,
       CASE u.role::text
         WHEN 'ADMIN' THEN CASE
           WHEN ref = 'SELLER_APPLICATION' THEN '/admin/shops'
           WHEN ref = 'RETURN' AND rid IS NOT NULL THEN '/admin/returns/' || rid
           WHEN ref IN ('RETURN','RETURN_ITEM') THEN '/admin/returns'
           WHEN ref = 'WITHDRAWAL' OR typ = 'WALLET' THEN '/admin/withdrawals'
           WHEN ref = 'CAMPAIGN' THEN '/admin/campaigns'
           WHEN ref = 'PRODUCT' THEN '/admin/moderation'
           WHEN ref = 'ORDER' OR typ = 'ORDER' THEN '/admin/orders'
           ELSE '/notifications' END
         WHEN 'SELLER' THEN CASE
           WHEN ref = 'ORDER' AND rid IS NOT NULL THEN '/seller/orders/' || rid
           WHEN ref = 'RETURN' AND rid IS NOT NULL THEN '/seller/returns?focus=' || rid
           WHEN ref IN ('RETURN','RETURN_ITEM') THEN '/seller/returns'
           WHEN ref = 'WITHDRAWAL' OR typ = 'WALLET' THEN '/seller/finance'
           WHEN ref = 'REVIEW' OR typ = 'REVIEW' THEN '/seller/reviews'
           WHEN ref = 'CAMPAIGN' THEN '/seller/campaigns'
           WHEN ref = 'PROMOTION' OR typ = 'PROMOTION' THEN '/seller/promotions'
           WHEN ref IN ('LOW_STOCK','SKU') THEN '/seller/inventory'
           WHEN ref = 'PRODUCT' THEN CASE WHEN rid IS NOT NULL THEN '/seller/products/' || rid || '/edit' ELSE '/seller/products' END
           WHEN ref = 'USER' OR typ = 'FOLLOW' THEN '/seller/customers'
           WHEN ref = 'SELLER_POST' THEN '/feed'
           WHEN typ = 'ORDER' THEN '/seller/orders'
           ELSE '/notifications' END
         ELSE CASE
           WHEN (ref = 'ORDER' OR typ = 'ORDER') AND rid IS NOT NULL AND ref NOT IN ('RETURN','PAYMENT_INTENT') THEN '/orders/' || rid
           WHEN ref = 'RETURN' AND rid IS NOT NULL THEN '/returns/' || rid
           WHEN ref IN ('RETURN','RETURN_ITEM','PAYMENT_INTENT') THEN '/orders'
           WHEN ref = 'PRODUCT' AND rid IS NOT NULL THEN '/products/' || rid
           WHEN ref = 'SHOP' AND rid IS NOT NULL THEN '/shop/' || rid
           WHEN ref = 'SELLER_POST' THEN '/feed'
           ELSE '/notifications' END
       END,
       n."isRead", n."createdAt"
FROM v1_backup."Notification" n
JOIN "User" u ON u.id = n."userId"
CROSS JOIN LATERAL (SELECT COALESCE(n."referenceType", '') AS ref, n."referenceId" AS rid, n.type::text AS typ) x;

-- ── Mạng xã hội shop ──
INSERT INTO "SellerPost" (id, "sellerId", content, images, "productIds", "likedUserIds", "deletedAt", "createdAt")
SELECT id, "sellerId", content, COALESCE(images, '{}'),
       CASE WHEN "productId" IS NOT NULL AND NOT ("productId" = ANY(COALESCE("productIds", '{}')))
            THEN array_prepend("productId", COALESCE("productIds", '{}')) ELSE COALESCE("productIds", '{}') END,
       COALESCE("likedUserIds", '{}'),
       -- Bài hẹn giờ chưa đăng (bỏ ở v2) → ẩn như bài đã xóa
       CASE WHEN "deletedAt" IS NULL AND "publishedAt" IS NULL AND "publishAt" IS NOT NULL AND "publishAt" > now() THEN now() ELSE "deletedAt" END,
       COALESCE("publishedAt", "createdAt")
FROM v1_backup."SellerPost";

INSERT INTO "SellerFollow" (id, "followerId", "sellerId", "createdAt")
SELECT id, "followerId", "sellerId", "createdAt" FROM v1_backup."SellerFollow";

-- ── Job nền: vận đơn giờ nằm trên đơn (payload shipmentId → orderId), job của tính năng đã bỏ → DEAD ──
INSERT INTO "BackgroundJob" (id, type, payload, status, "runAt", attempts, "maxAttempts", "lockedBy", "lockedUntil", "lastError",
                             "dedupeKey", "finishedAt", "createdAt", "updatedAt")
SELECT j.id, j.type,
       CASE WHEN j.type = 'shipment:create' AND j.payload ? 'shipmentId'
            THEN jsonb_build_object('orderId', (SELECT s."orderId" FROM v1_backup."Shipment" s WHERE s.id = (j.payload->>'shipmentId')::int))
            ELSE j.payload END,
       CASE WHEN j.status::text IN ('QUEUED','RUNNING') AND j.type NOT IN (
              'campaign:tick','finance:credit-missing','jobs:purge-finished','payment:expire-pending','returns:overdue-notice',
              'review:remind','review:remind-scan','seller-assistant:daily-digest','shipment:apply-order','shipment:create','shipment:reconcile')
            THEN 'DEAD' ELSE j.status::text END::"JobStatus",
       j."runAt", j.attempts, j."maxAttempts", j."lockedBy", j."lockedUntil", j."lastError", j."dedupeKey", j."finishedAt", j."createdAt", j."updatedAt"
FROM v1_backup."BackgroundJob" j;

-- ── Đặt lại sequence theo id đã chép ──
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind = 'r' AND EXISTS (
              SELECT 1 FROM information_schema.columns k WHERE k.table_schema = 'public' AND k.table_name = c.relname
                AND k.column_name = 'id' AND k.column_default LIKE 'nextval%')
  LOOP
    EXECUTE format('SELECT setval(pg_get_serial_sequence(%L, ''id''), COALESCE((SELECT max(id) FROM %I), 0) + 1, false)', '"' || t || '"', t);
  END LOOP;
END $$;

-- ── Kiểm tra sau khi chép (sai thì cả migration rollback) ──
DO $$
BEGIN
  IF (SELECT count(*) FROM "User") <> (SELECT count(*) FROM v1_backup."User") THEN RAISE EXCEPTION 'Lệch số User'; END IF;
  IF (SELECT count(*) FROM "Product") <> (SELECT count(*) FROM v1_backup."Product") THEN RAISE EXCEPTION 'Lệch số Product'; END IF;
  IF (SELECT count(*) FROM "Order") <> (SELECT count(*) FROM v1_backup."Order") THEN RAISE EXCEPTION 'Lệch số Order'; END IF;
  IF (SELECT count(*) FROM "OrderItem") <> (SELECT count(*) FROM v1_backup."ProductSKUSnapshot") THEN RAISE EXCEPTION 'Lệch số OrderItem'; END IF;
  IF (SELECT count(*) FROM "WalletTransaction") <> (SELECT count(*) FROM v1_backup."WalletTransaction") THEN RAISE EXCEPTION 'Lệch số bút toán ví'; END IF;
  IF EXISTS (SELECT 1 FROM "Order" WHERE total <> subtotal - discount + "shippingFee") THEN RAISE EXCEPTION 'Tiền đơn không khớp total = subtotal - discount + shippingFee'; END IF;
  IF EXISTS (SELECT 1 FROM "Wallet" w WHERE w.balance <> COALESCE((SELECT sum(amount) FROM "WalletTransaction" t WHERE t."walletId" = w.id), 0))
    THEN RAISE NOTICE 'Có ví lệch số dư (đã lệch từ dữ liệu cũ) — xem trang Đối soát'; END IF;
  IF EXISTS (SELECT 1 FROM "User" u WHERE u.role = 'SELLER' AND NOT EXISTS (SELECT 1 FROM "Shop" s WHERE s."sellerId" = u.id))
    THEN RAISE EXCEPTION 'Có SELLER chưa có Shop'; END IF;
END $$;

-- ═════════════════════════ Khóa ngoại (sau khi chép dữ liệu) ═════════════════════════
-- AddForeignKey
ALTER TABLE "Shop" ADD CONSTRAINT "Shop_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RefreshToken" ADD CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "Brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SKU" ADD CONSTRAINT "SKU_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryMovement" ADD CONSTRAINT "InventoryMovement_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_lockedPaymentIntentId_fkey" FOREIGN KEY ("lockedPaymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderHistory" ADD CONSTRAINT "OrderHistory_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentIntent" ADD CONSTRAINT "PaymentIntent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Promotion" ADD CONSTRAINT "Promotion_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Promotion" ADD CONSTRAINT "Promotion_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlashSaleItem" ADD CONSTRAINT "FlashSaleItem_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FlashSaleItem" ADD CONSTRAINT "FlashSaleItem_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromotionRedemption" ADD CONSTRAINT "PromotionRedemption_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromotionRedemption" ADD CONSTRAINT "PromotionRedemption_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromotionRedemption" ADD CONSTRAINT "PromotionRedemption_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromotionRedemption" ADD CONSTRAINT "PromotionRedemption_paymentIntentId_fkey" FOREIGN KEY ("paymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PromotionRedemption" ADD CONSTRAINT "PromotionRedemption_flashSaleItemId_fkey" FOREIGN KEY ("flashSaleItemId") REFERENCES "FlashSaleItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Wallet" ADD CONSTRAINT "Wallet_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "Wallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WithdrawalRequest" ADD CONSTRAINT "WithdrawalRequest_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Message" ADD CONSTRAINT "Message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerFollow" ADD CONSTRAINT "SellerFollow_followerId_fkey" FOREIGN KEY ("followerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerFollow" ADD CONSTRAINT "SellerFollow_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerPost" ADD CONSTRAINT "SellerPost_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRegistration" ADD CONSTRAINT "CampaignRegistration_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRegistration" ADD CONSTRAINT "CampaignRegistration_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRegistration" ADD CONSTRAINT "CampaignRegistration_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampaignRegistration" ADD CONSTRAINT "CampaignRegistration_promotionId_fkey" FOREIGN KEY ("promotionId") REFERENCES "Promotion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnRequest" ADD CONSTRAINT "ReturnRequest_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnRequest" ADD CONSTRAINT "ReturnRequest_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnRequest" ADD CONSTRAINT "ReturnRequest_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnItem" ADD CONSTRAINT "ReturnItem_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "ReturnRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnItem" ADD CONSTRAINT "ReturnItem_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
