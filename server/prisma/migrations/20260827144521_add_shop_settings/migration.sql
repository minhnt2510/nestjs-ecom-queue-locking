-- CreateTable
CREATE TABLE "ShopSetting" (
    "id" SERIAL NOT NULL,
    "sellerId" INTEGER NOT NULL,
    "logo" TEXT,
    "banner" TEXT,
    "description" TEXT,
    "pickupAddress" TEXT,
    "shippingChannels" JSONB,
    "operatingHours" JSONB,
    "vacationMode" BOOLEAN NOT NULL DEFAULT false,
    "chatEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShopSetting_sellerId_key" ON "ShopSetting"("sellerId");

-- AddForeignKey
ALTER TABLE "ShopSetting" ADD CONSTRAINT "ShopSetting_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

