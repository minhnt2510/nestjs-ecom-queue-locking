-- GĐ3: giao hàng (provider Tự giao + Mô phỏng, chốt 13/10 không dùng GHN).
-- Chỉ thêm bảng/cột; địa chỉ và đơn cũ giữ nguyên chuỗi văn bản.

-- CreateEnum
CREATE TYPE "AreaRegion" AS ENUM ('NORTH', 'CENTRAL', 'SOUTH');
CREATE TYPE "ShippingProviderCode" AS ENUM ('SELF', 'SIM');
CREATE TYPE "ShipmentStatus" AS ENUM ('CREATED', 'PICKING', 'IN_TRANSIT', 'DELIVERED', 'FAILED', 'RETURNING', 'RETURNED', 'CANCELLED');

-- CreateTable AdminArea + seed 34 tỉnh/thành (Nghị quyết 202/2025/QH15)
CREATE TABLE "AdminArea" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" "AreaRegion" NOT NULL,
    "isCity" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL,
    CONSTRAINT "AdminArea_pkey" PRIMARY KEY ("code")
);
INSERT INTO "AdminArea" ("code", "name", "region", "isCity", "sortOrder") VALUES
  ('TUYEN_QUANG', 'Tuyên Quang', 'NORTH', false, 1),
  ('CAO_BANG', 'Cao Bằng', 'NORTH', false, 2),
  ('LAI_CHAU', 'Lai Châu', 'NORTH', false, 3),
  ('LAO_CAI', 'Lào Cai', 'NORTH', false, 4),
  ('THAI_NGUYEN', 'Thái Nguyên', 'NORTH', false, 5),
  ('DIEN_BIEN', 'Điện Biên', 'NORTH', false, 6),
  ('LANG_SON', 'Lạng Sơn', 'NORTH', false, 7),
  ('SON_LA', 'Sơn La', 'NORTH', false, 8),
  ('PHU_THO', 'Phú Thọ', 'NORTH', false, 9),
  ('HA_NOI', 'Hà Nội', 'NORTH', true, 10),
  ('HAI_PHONG', 'Hải Phòng', 'NORTH', true, 11),
  ('BAC_NINH', 'Bắc Ninh', 'NORTH', false, 12),
  ('QUANG_NINH', 'Quảng Ninh', 'NORTH', false, 13),
  ('HUNG_YEN', 'Hưng Yên', 'NORTH', false, 14),
  ('NINH_BINH', 'Ninh Bình', 'NORTH', false, 15),
  ('THANH_HOA', 'Thanh Hóa', 'CENTRAL', false, 16),
  ('NGHE_AN', 'Nghệ An', 'CENTRAL', false, 17),
  ('HA_TINH', 'Hà Tĩnh', 'CENTRAL', false, 18),
  ('QUANG_TRI', 'Quảng Trị', 'CENTRAL', false, 19),
  ('HUE', 'Huế', 'CENTRAL', true, 20),
  ('DA_NANG', 'Đà Nẵng', 'CENTRAL', true, 21),
  ('QUANG_NGAI', 'Quảng Ngãi', 'CENTRAL', false, 22),
  ('GIA_LAI', 'Gia Lai', 'CENTRAL', false, 23),
  ('DAK_LAK', 'Đắk Lắk', 'CENTRAL', false, 24),
  ('KHANH_HOA', 'Khánh Hòa', 'CENTRAL', false, 25),
  ('LAM_DONG', 'Lâm Đồng', 'CENTRAL', false, 26),
  ('DONG_NAI', 'Đồng Nai', 'SOUTH', false, 27),
  ('TAY_NINH', 'Tây Ninh', 'SOUTH', false, 28),
  ('HO_CHI_MINH', 'TP. Hồ Chí Minh', 'SOUTH', true, 29),
  ('DONG_THAP', 'Đồng Tháp', 'SOUTH', false, 30),
  ('AN_GIANG', 'An Giang', 'SOUTH', false, 31),
  ('VINH_LONG', 'Vĩnh Long', 'SOUTH', false, 32),
  ('CAN_THO', 'Cần Thơ', 'SOUTH', true, 33),
  ('CA_MAU', 'Cà Mau', 'SOUTH', false, 34);

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "shippingProvinceCode" TEXT;
ALTER TABLE "UserAddress" ADD COLUMN "provinceCode" TEXT;
ALTER TABLE "ShopSetting" ADD COLUMN "pickupProvinceCode" TEXT,
  ADD COLUMN "shippingProvider" "ShippingProviderCode" NOT NULL DEFAULT 'SIM';

-- CreateTable Shipment
CREATE TABLE "Shipment" (
    "id" SERIAL NOT NULL,
    "orderId" INTEGER NOT NULL,
    "shopId" INTEGER NOT NULL,
    "provider" "ShippingProviderCode" NOT NULL,
    "trackingCode" TEXT,
    "status" "ShipmentStatus" NOT NULL DEFAULT 'CREATED',
    "fee" INTEGER NOT NULL DEFAULT 0,
    "codAmount" INTEGER NOT NULL DEFAULT 0,
    "weightGram" INTEGER NOT NULL DEFAULT 0,
    "fromProvinceCode" TEXT,
    "toProvinceCode" TEXT,
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable ShipmentEvent
CREATE TABLE "ShipmentEvent" (
    "id" SERIAL NOT NULL,
    "shipmentId" INTEGER NOT NULL,
    "eventKey" TEXT NOT NULL,
    "status" "ShipmentStatus" NOT NULL,
    "note" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShipmentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_orderId_key" ON "Shipment"("orderId");
CREATE UNIQUE INDEX "Shipment_trackingCode_key" ON "Shipment"("trackingCode");
CREATE INDEX "Shipment_shopId_status_idx" ON "Shipment"("shopId", "status");
CREATE UNIQUE INDEX "ShipmentEvent_shipmentId_eventKey_key" ON "ShipmentEvent"("shipmentId", "eventKey");
CREATE INDEX "ShipmentEvent_shipmentId_occurredAt_idx" ON "ShipmentEvent"("shipmentId", "occurredAt");

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Gán mã tỉnh cho sổ địa chỉ cũ khi tên tỉnh khớp (bỏ tiền tố "TP."/"Thành phố"/"Tỉnh"); không khớp thì để trống.
UPDATE "UserAddress" ua SET "provinceCode" = a."code"
FROM "AdminArea" a
WHERE ua."provinceCode" IS NULL
  AND lower(regexp_replace(trim(ua."province"), '^(tp\.?|thành phố|tỉnh)\s*', '', 'i'))
    = lower(regexp_replace(a."name", '^TP\.\s*', ''));
