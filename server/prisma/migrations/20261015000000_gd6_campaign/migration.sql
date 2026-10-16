-- GĐ4.4 hạn xử lý đơn theo shop + GĐ6.1 chiến dịch sàn. Chỉ thêm, không đổi/xóa dữ liệu cũ.

-- GĐ4.4
ALTER TABLE "ShopSetting" ADD COLUMN "confirmHours" INTEGER NOT NULL DEFAULT 24;
ALTER TABLE "ShopSetting" ADD COLUMN "handoverHours" INTEGER NOT NULL DEFAULT 48;

-- GĐ6.1
CREATE TYPE "CampaignStatus" AS ENUM ('DRAFT', 'UPCOMING', 'RUNNING', 'ENDED', 'CANCELLED');
CREATE TYPE "CampaignRegistrationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'CANCELLED');

CREATE TABLE "Campaign" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "bannerUrl" TEXT,
    "status" "CampaignStatus" NOT NULL DEFAULT 'DRAFT',
    "registerStartAt" TIMESTAMP(3) NOT NULL,
    "registerEndAt" TIMESTAMP(3) NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "minDiscountPercent" INTEGER NOT NULL DEFAULT 0,
    "maxPrice" INTEGER,
    "categoryIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "maxSkusPerShop" INTEGER NOT NULL DEFAULT 20,
    "maxQuotaPerSku" INTEGER NOT NULL DEFAULT 100,
    "perUserLimit" INTEGER NOT NULL DEFAULT 3,
    "cancelReason" TEXT,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Campaign_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Campaign_status_startAt_idx" ON "Campaign"("status", "startAt");
CREATE INDEX "Campaign_slug_status_idx" ON "Campaign"("slug", "status");

CREATE TABLE "CampaignSlot" (
    "id" SERIAL NOT NULL,
    "campaignId" INTEGER NOT NULL,
    "label" TEXT,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CampaignSlot_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CampaignSlot_campaignId_startAt_idx" ON "CampaignSlot"("campaignId", "startAt");
ALTER TABLE "CampaignSlot" ADD CONSTRAINT "CampaignSlot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "CampaignRegistration" (
    "id" SERIAL NOT NULL,
    "campaignId" INTEGER NOT NULL,
    "slotId" INTEGER NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "productId" INTEGER NOT NULL,
    "skuId" INTEGER NOT NULL,
    "campaignPrice" INTEGER NOT NULL,
    "quota" INTEGER NOT NULL,
    "originalPrice" INTEGER NOT NULL,
    "status" "CampaignRegistrationStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedById" INTEGER,
    "reviewedAt" TIMESTAMP(3),
    "promotionId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CampaignRegistration_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CampaignRegistration_slotId_skuId_key" ON "CampaignRegistration"("slotId", "skuId");
CREATE INDEX "CampaignRegistration_campaignId_status_idx" ON "CampaignRegistration"("campaignId", "status");
CREATE INDEX "CampaignRegistration_sellerId_status_idx" ON "CampaignRegistration"("sellerId", "status");
ALTER TABLE "CampaignRegistration" ADD CONSTRAINT "CampaignRegistration_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CampaignRegistration" ADD CONSTRAINT "CampaignRegistration_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "CampaignSlot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CampaignRegistration" ADD CONSTRAINT "CampaignRegistration_skuId_fkey" FOREIGN KEY ("skuId") REFERENCES "SKU"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Promotion" ADD COLUMN "campaignSlotId" INTEGER;
CREATE INDEX "Promotion_campaignSlotId_idx" ON "Promotion"("campaignSlotId");
ALTER TABLE "Promotion" ADD CONSTRAINT "Promotion_campaignSlotId_fkey" FOREIGN KEY ("campaignSlotId") REFERENCES "CampaignSlot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
