-- Gộp bảng: 64 → 45 bảng. Dữ liệu của bảng bị gộp được chuyển sang cột mới trước khi xóa bảng.

-- ── 1. Cột mới ────────────────────────────────────────────────────────────────
ALTER TABLE "RefreshToken" ADD COLUMN "deviceToken" TEXT, ADD COLUMN "ip" TEXT, ADD COLUMN "userAgent" TEXT;
ALTER TABLE "ShopSetting"
  ADD COLUMN "payoutBankName" TEXT,
  ADD COLUMN "payoutAccountNumber" TEXT,
  ADD COLUMN "payoutAccountHolder" TEXT,
  ADD COLUMN "payoutUpdatedAt" TIMESTAMP(3);
ALTER TABLE "CartItem" ADD COLUMN "lockedPaymentIntentId" INTEGER;
ALTER TABLE "Order" ADD COLUMN "checkoutKey" TEXT;
ALTER TABLE "RiskCase" ADD COLUMN "events" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "SellerPost" ADD COLUMN "likedUserIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "Shipment" ADD COLUMN "events" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Role" ADD COLUMN "permissionIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "Promotion" ADD COLUMN "productIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
ALTER TABLE "User"
  ADD COLUMN "wishlistProductIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
  ADD COLUMN "addresses" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Product"
  ADD COLUMN "categoryIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
  ADD COLUMN "variants" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "SKU" ADD COLUMN "optionIds" INTEGER[] DEFAULT ARRAY[]::INTEGER[];

-- ── 2. Chuyển dữ liệu ─────────────────────────────────────────────────────────
-- Thiết bị đăng nhập: gắn IP/user-agent gần nhất của người dùng vào refresh token đang có.
UPDATE "RefreshToken" r
   SET "deviceToken" = d."token", "ip" = d."ip", "userAgent" = d."userAgent"
  FROM (SELECT DISTINCT ON ("userId") * FROM "Device" ORDER BY "userId", "lastActiveAt" DESC) d
 WHERE d."userId" = r."userId";

-- Tài khoản nhận tiền → cấu hình shop (tạo dòng cấu hình nếu shop chưa có).
INSERT INTO "ShopSetting" ("sellerId", "updatedAt")
SELECT a."userId", NOW() FROM "ShopPayoutAccount" a
 WHERE NOT EXISTS (SELECT 1 FROM "ShopSetting" s WHERE s."sellerId" = a."userId");
UPDATE "ShopSetting" s
   SET "payoutBankName" = a."bankName", "payoutAccountNumber" = a."accountNumber",
       "payoutAccountHolder" = a."accountHolder", "payoutUpdatedAt" = a."updatedAt"
  FROM "ShopPayoutAccount" a
 WHERE a."userId" = s."sellerId";

-- Khóa giỏ hàng của giao dịch thanh toán.
UPDATE "CartItem" c SET "lockedPaymentIntentId" = l."paymentIntentId"
  FROM "PaymentCartLock" l WHERE l."cartItemId" = c."id";

-- Khóa chống đặt lặp → từng đơn của lần checkout.
UPDATE "Order" o SET "checkoutKey" = r."requestKey"
  FROM "CheckoutRequest" r WHERE o."id" = ANY(r."orderIds") AND o."userId" = r."userId";

-- Lịch sử hồ sơ rủi ro (mới nhất trước).
UPDATE "RiskCase" c SET "events" = e.list
  FROM (SELECT "caseId", jsonb_agg(jsonb_build_object(
          'id', "id", 'actorId', "actorId", 'action', "action", 'reason', "reason",
          'evidence', "evidence", 'createdAt', to_char("createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
          ORDER BY "id" DESC) AS list
          FROM "RiskCaseEvent" GROUP BY "caseId") e
 WHERE e."caseId" = c."id";

-- Lượt thích bài đăng.
UPDATE "SellerPost" p SET "likedUserIds" = l.ids
  FROM (SELECT "postId", array_agg("userId" ORDER BY "createdAt") AS ids FROM "SellerPostLike" GROUP BY "postId") l
 WHERE l."postId" = p."id";

-- Hành trình vận đơn (theo thời gian).
UPDATE "Shipment" s SET "events" = e.list
  FROM (SELECT "shipmentId", jsonb_agg(jsonb_build_object(
          'id', "id", 'eventKey', "eventKey", 'status', "status", 'note', "note",
          'occurredAt', to_char("occurredAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
          ORDER BY "occurredAt", "id") AS list
          FROM "ShipmentEvent" GROUP BY "shipmentId") e
 WHERE e."shipmentId" = s."id";

-- Quyền của vai trò.
UPDATE "Role" r SET "permissionIds" = p.ids
  FROM (SELECT "roleId", array_agg("permissionId" ORDER BY "permissionId") AS ids FROM "PermissionsRole" GROUP BY "roleId") p
 WHERE p."roleId" = r."id";

-- Sản phẩm áp dụng khuyến mãi.
UPDATE "Promotion" pr SET "productIds" = p.ids
  FROM (SELECT "promotionId", array_agg("productId" ORDER BY "productId") AS ids FROM "PromotionProduct" GROUP BY "promotionId") p
 WHERE p."promotionId" = pr."id";

-- Sản phẩm yêu thích (mới nhất trước).
UPDATE "User" u SET "wishlistProductIds" = w.ids
  FROM (SELECT "userId", array_agg("productId" ORDER BY "createdAt" DESC) AS ids FROM "WishlistItem" GROUP BY "userId") w
 WHERE w."userId" = u."id";

-- Sổ địa chỉ.
UPDATE "User" u SET "addresses" = a.list
  FROM (SELECT "userId", jsonb_agg(jsonb_build_object(
          'id', "id", 'fullName', "fullName", 'phone', "phone", 'province', "province",
          'provinceCode', "provinceCode", 'district', "district", 'ward', "ward", 'detail', "detail",
          'isDefault', "isDefault",
          'createdAt', to_char("createdAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
          'updatedAt', to_char("updatedAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'))
          ORDER BY "id") AS list
          FROM "UserAddress" GROUP BY "userId") a
 WHERE a."userId" = u."id";

-- Danh mục của sản phẩm.
UPDATE "Product" p SET "categoryIds" = c.ids
  FROM (SELECT "productId", array_agg("categoryId" ORDER BY "categoryId") AS ids FROM "ProductsCategory" GROUP BY "productId") c
 WHERE c."productId" = p."id";

-- Phân loại (chỉ phân loại/lựa chọn chưa xóa), giữ nguyên id cũ.
UPDATE "Product" p SET "variants" = v.list
  FROM (SELECT va."productId", jsonb_agg(jsonb_build_object(
          'id', va."id", 'name', va."name",
          'options', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', o."id", 'value', o."value") ORDER BY o."id")
                                 FROM "VariantOption" o WHERE o."variantId" = va."id" AND o."deletedAt" IS NULL), '[]'::jsonb))
          ORDER BY va."id") AS list
          FROM "Variant" va WHERE va."deletedAt" IS NULL GROUP BY va."productId") v
 WHERE v."productId" = p."id";

-- Lựa chọn của SKU, theo thứ tự phân loại.
UPDATE "SKU" k SET "optionIds" = s.ids
  FROM (SELECT so."skuId", array_agg(so."variantOptionId" ORDER BY o."variantId", o."id") AS ids
          FROM "SkusVariantOption" so JOIN "VariantOption" o ON o."id" = so."variantOptionId"
         GROUP BY so."skuId") s
 WHERE s."skuId" = k."id";

-- ── 3. Ràng buộc, chỉ mục ─────────────────────────────────────────────────────
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_lockedPaymentIntentId_fkey"
  FOREIGN KEY ("lockedPaymentIntentId") REFERENCES "PaymentIntent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "CartItem_lockedPaymentIntentId_idx" ON "CartItem"("lockedPaymentIntentId");
CREATE INDEX "Order_userId_checkoutKey_idx" ON "Order"("userId", "checkoutKey");
CREATE INDEX "Product_categoryIds_idx" ON "Product" USING GIN ("categoryIds");

-- ── 4. Xóa bảng đã gộp ────────────────────────────────────────────────────────
DROP TABLE IF EXISTS "ShipmentEvent" CASCADE;
DROP TABLE IF EXISTS "AdminArea" CASCADE;
DROP TYPE IF EXISTS "AreaRegion";
DROP TABLE IF EXISTS "CheckoutRequest" CASCADE;
DROP TABLE IF EXISTS "DomainEvent" CASCADE;
DROP TABLE IF EXISTS "SellerPostLike" CASCADE;
DROP TABLE IF EXISTS "UserAddress" CASCADE;
DROP TABLE IF EXISTS "RiskCaseEvent" CASCADE;
DROP TABLE IF EXISTS "WishlistItem" CASCADE;
DROP TABLE IF EXISTS "SkusVariantOption" CASCADE;
DROP TABLE IF EXISTS "PermissionsRole" CASCADE;
DROP TABLE IF EXISTS "ProductsCategory" CASCADE;
DROP TABLE IF EXISTS "ShopPayoutAccount" CASCADE;
DROP TABLE IF EXISTS "PaymentTransaction" CASCADE;
DROP TABLE IF EXISTS "PromotionProduct" CASCADE;
DROP TABLE IF EXISTS "PaymentCartLock" CASCADE;
DROP TABLE IF EXISTS "VariantOption" CASCADE;
DROP TABLE IF EXISTS "Variant" CASCADE;
DROP TABLE IF EXISTS "Device" CASCADE;
DROP TABLE IF EXISTS "UserTranslation" CASCADE;
