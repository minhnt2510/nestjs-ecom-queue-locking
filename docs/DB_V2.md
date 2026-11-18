# DB v2 — schema tối giản (31 model)

Schema nằm ở `server/prisma/schema.prisma` (đã thay schema cũ, xem phần Triển khai ở cuối). Kết quả `prisma validate` (Prisma 7.9.0):

```
Prisma schema loaded from prisma/schema.prisma.
The schema at prisma/schema.prisma is valid 🚀
```

## 1. Lệch so với spec (ưu tiên toàn vẹn dữ liệu, mục 7)

| Spec | Schema v2 | Lý do |
|---|---|---|
| `Order @@unique([userId, checkoutKey])` | `@@unique([userId, checkoutKey, sellerId])` | Một lần checkout nhiều shop tạo **mỗi shop một đơn** với cùng `checkoutKey` (`order-checkout.repository.ts:200–220`). Dùng unique 2 cột thì checkout giỏ có từ 2 shop trở lên sẽ lỗi. Thêm `sellerId` vẫn chống đặt trùng: cùng một key, mỗi shop chỉ có 1 đơn. |
| Field ~300 | 285 field dữ liệu + 96 field relation = **381** | Prisma bắt buộc khai báo relation ở cả 2 phía. Số field dữ liệu đúng mục tiêu. Muốn còn khoảng 300 tổng thì phải bỏ một số foreign key (xem mục 7). |
| `User.phone` | đổi tên từ `phoneNumber` | Theo danh sách field ở mục 6 của spec |
| `RefreshToken` | `token` làm `@id` | Bảng cũ không có `id`; token vốn đã unique |

## 2. Đối chiếu luồng → bảng/field

### BUYER
| Luồng | Lưu ở |
|---|---|
| Đăng ký, OTP, quên mật khẩu | `User`, `VerificationCode(type)` |
| Đăng nhập mật khẩu / Google / làm mới token | `User.password`, `User.googleId`, `RefreshToken` |
| ⚠ 2FA (TOTP) | **bỏ** (`LOGIN_OTP` qua email vẫn giữ) |
| ⚠ Danh sách thiết bị đăng nhập | **bỏ** |
| Sổ địa chỉ | `User.addresses` (Json) |
| Xem, tìm sản phẩm | `Product(name, description, categoryIds, isPublic, moderationStatus)`, `SKU` |
| ⚠ Lọc theo thuộc tính | `Product.attributes` (Json) theo `Category.attributes`. Lọc bằng jsonb, chậm hơn |
| ⚠ Sắp xếp/lọc theo giá | không còn `basePrice`, phải tính `MIN(SKU.price)` |
| ⚠ Giá gạch ngang | **bỏ** |
| Wishlist | `User.wishlistProductIds` |
| Giỏ hàng | `CartItem` (khóa khi đang thanh toán: `lockedPaymentIntentId`) |
| Checkout (voucher, flash sale, combo) | `Order` (mỗi shop một đơn, `checkoutKey`), `OrderItem`, `PromotionRedemption`, `FlashSaleItem.sold`, `InventoryMovement(SALE/RESERVE)` |
| ⚠ Chi tiết giảm giá trên đơn | gộp thành `Order.discount`, không tách sản phẩm/combo/voucher |
| Thanh toán COD | `Order.paymentMethod = COD` |
| Thanh toán VNPAY / VietQR | `PaymentIntent(checkout Json, providerRef unique, checkoutUrl, transferContent, expiresAt)` |
| Theo dõi đơn | `Order.status`, `OrderHistory` |
| Theo dõi vận đơn | `Order.carrier, trackingCode, shipmentStatus, shipmentEvents` |
| Hủy đơn | `Order.status`, `OrderHistory(actor = BUYER, note)`, `InventoryMovement(CANCEL_RESTOCK)`, `PromotionRedemption.status = RELEASED` |
| Đánh giá có ảnh | `Review(rating, content, images)` |
| Trả hàng | `ReturnRequest`, `ReturnItem(orderItemId, quantity, refund)`. Hạn = ngày DELIVERED trong `OrderHistory` + 7 |
| ⚠ Khiếu nại trả hàng | `ReturnRequest.disputeNote` (một nội dung chung, không tách bên mua/bên bán, không có ảnh shop) |
| Hoàn tiền | `ReturnRequest.refundRef, refundedAt`, `PaymentIntent.status/refundedAt`. ⚠ Mỗi yêu cầu chỉ hoàn một lần |
| Chat | `Conversation`, `Message(attachment Json)` |
| Follow shop, xem/like bài | `SellerFollow`, `SellerPost.likedUserIds` |
| Thông báo | `Notification(link, isRead)` |

### SELLER
| Luồng | Lưu ở |
|---|---|
| Hồ sơ mở shop | `Shop(applicationStatus, applicationNote, citizenId)`, `User.role = SELLER` |
| Cài đặt shop | `Shop(name, logo, banner, description, pickup*, vacationMode, autoReplyMessage)` |
| ⚠ Kênh giao hàng, giờ hoạt động, tắt chat/thông báo, tự ẩn khi hết hàng | **bỏ** |
| ⚠ SLA riêng | **bỏ**, dùng hằng số 24h/48h |
| ⚠ Tài khoản phụ | **bỏ** |
| CRUD sản phẩm, phân loại, thuộc tính | `Product(sellerId, variants, attributes)`, `SKU(value, price, stock, image, optionIds)` |
| ⚠ Nháp, hẹn giờ đăng | **bỏ** |
| ⚠ Mã SKU riêng, barcode, kích thước, ngưỡng sắp hết | **bỏ** |
| ⚠ Phí ship theo cân nặng | **bỏ** `weightGram`, tính theo tỉnh |
| Nhập/điều chỉnh kho | `SKU.stock`, `InventoryMovement(IMPORT/ADJUST)` |
| Xử lý đơn | `Order(sellerId, status)`, `OrderHistory(actor = SELLER)` |
| Tạo vận đơn | `Order.carrier, trackingCode, shipmentStatus` |
| Khuyến mãi | `Promotion(sellerId, type, discountType, discountValue, combo Json, productIds)`, `FlashSaleItem` |
| ⚠ Voucher theo đối tượng | **bỏ** |
| Đăng ký chiến dịch | `CampaignRegistration(campaignId, skuId)` unique |
| Trả lời đánh giá | `Review.reply` |
| Chat, tự trả lời | `Message`, `Shop.autoReplyMessage` |
| Bài đăng | `SellerPost(content, images, productIds)` |
| ⚠ Ghim bài, loại bài, đếm click, hẹn giờ bài | **bỏ** |
| Xử lý trả hàng | `ReturnRequest.status`, `ReturnItem.disposition`, `InventoryMovement(RETURN_RESTOCK)` |
| Ví | `Wallet.balance`, `WalletTransaction(REVENUE/REFUND)` unique theo sự kiện |
| Rút tiền 2 bước | `WithdrawalRequest(PENDING → APPROVED → PAID / FAILED / REJECTED)`, `WalletTransaction(WITHDRAW, WITHDRAW_REVERSAL)`. ⚠ Không lưu người duyệt, thời điểm duyệt/chi |
| Tài khoản nhận tiền mặc định | `Shop.payoutBank/Account/Holder` |

### ADMIN
| Luồng | Lưu ở |
|---|---|
| Duyệt shop | `Shop.applicationStatus/applicationNote` |
| Duyệt sản phẩm | `Product.moderationStatus` |
| Danh mục, thương hiệu, thuộc tính | `Category(name, parentId, attributes)`, `Brand(name, logo)` |
| ⚠ Vai trò, quyền động | **bỏ**, dùng `User.role` |
| ⚠ Quản lý ngôn ngữ | **bỏ** |
| Khóa user | `User.status` |
| Chiến dịch | `Campaign` (⚠ một khung giờ) |
| Duyệt đăng ký chiến dịch | `CampaignRegistration.status`, sinh `Promotion(campaignId)` + `FlashSaleItem` |
| Duyệt rút tiền | `WithdrawalRequest.status, bankReference, note` |
| Phân xử khiếu nại | `ReturnRequest.status = DISPUTED → resolution` |
| Hoàn tiền thanh toán online | `PaymentIntent.status (REFUND_REQUIRED → REFUNDED), refundedAt` |
| ⚠ Hồ sơ rủi ro | **bỏ** |
| Theo dõi job | `BackgroundJob` |
| Dashboard | tính từ `Order`, `OrderItem`, `WalletTransaction` |

## 3. Thống kê

| | Cũ | Mới |
|---|---|---|
| Model | 45 | **31** |
| Enum | 31 | 24 |
| Field dữ liệu | 566 | **285** |
| Field relation | 166 | 96 |
| Tổng field | 732 | 381 |

**31 model:** User, Shop, VerificationCode, RefreshToken, Category, Brand, Product, SKU, InventoryMovement, CartItem, Order, OrderItem, OrderHistory, PaymentIntent, Promotion, FlashSaleItem, PromotionRedemption, Review, Wallet, WalletTransaction, WithdrawalRequest, Conversation, Message, Notification, SellerFollow, SellerPost, Campaign, CampaignRegistration, ReturnRequest, ReturnItem, BackgroundJob

**Enum bỏ:** PromotionAudience, ComboType, RiskSubjectType, RiskRule, RiskPriority, RiskCaseStatus, AttributeType, SellerPostType (ShipmentStatus bỏ giá trị RETURNING). **Enum thêm:** UserRole.

## 4. File phải sửa

Danh sách lấy bằng cách quét tên model/field bị bỏ hoặc đổi tên trong code: khoảng **194 file BE** và **92 file FE** (chưa tính `src/api/generated`, sinh lại bằng orval). Ký hiệu ✂ = bỏ cả file hoặc cả module.

### BE (`server/src`)
| Module | File |
|---|---|
| core | ✂ `decorators/require-permissions.decorator.ts`, ✂ `guards/permission.guard.ts`, ✂ `guards/permission-cache.service.ts`, `guards/auth.guard.ts` (kiểm `role`), `i18n/language.interceptor.ts` (bỏ phần đọc Language từ DB), `core.module.ts`, `app.module.ts` |
| common | `constants/role.constants.ts`, `utils/money.ts`, `utils/product-price.ts`, `utils/sold-count.ts` |
| domain/repositories | ✂ `language`, ✂ `brand-translation`, ✂ `category-translation`, ✂ `permission`, ✂ `role`. Sửa `admin-access-policy`, `brand`, `category`, `cart`, `conversation`, `notification`, `order-checkout`, `order-status`, `order`, `order.types`, `product-read`, `product-sku`, `product.includes`, `product`, `product.types`, `promotion`, `review`, `user`, `wallet` |
| domain khác | ✂ `catalog/content-version.ts`, `inventory/inventory.service.ts`, `pricing/{attribution,pricing.core,pricing.service}.ts`, `shipping/{shipping.service,shipping.tariff,shipping-provider}.ts` |
| identity | ✂ `access-control/*`, ✂ `sub-account/*`, ✂ `auth/services/two-factor.service.ts`. Sửa `auth/{auth.controller,auth.service,dto/auth.dto,dto/otp.dto,services/token.service,seller-application-login}.ts`, `profile/*`, `user/{user.service,user.dto,seller-application.service,seller-application.dto}.ts` |
| catalog | `brand/*`, `category/*` (✂ `admin-category-attribute.*`, chuyển vào `category.service`), `product/*`, `bulk/*`, `inventory/*`, `review/*` |
| ordering | `cart/*`, `order/*`, `payment/{payment-confirmation,payment-refund,payment-reservation,payment-webhook,payment.service,payment.mapper,dto/payment.dto,gateways/vnpay.gateway}.ts` |
| logistics | `fulfillment/*`, `shipping/{shipment.service,shipping.controller,shipping.module,dto}`, `returns/*` (9 file) |
| marketing | `promotion/*`, `campaign/*` (9 file, bỏ slot), `social/*` (5 file) |
| finance | ✂ `risk/*`, `wallet/{finance.service,wallet-revenue.service,withdrawal.service,reconciliation.service,dto/*}`, `analytics/{admin-dashboard.service,analytics.service,analytics.core}.ts` |
| communication | `chat/{chat.service,dto/chat.dto}`, `notification/{notification.service,dto}` |
| shop | `settings/{shop-settings.service,shops.controller}`, `page/shop-page.service`, `performance/performance.service`, `customers/customers.service` |
| ai | `core/{ai.service,shopping-assistant.service,search-intent.service}`, `buyer-assistant.service`, `seller-assistant/seller-shop-data.service` |
| platform | ✂ `language/*` |
| khác | `prisma/seed.ts` và `scripts/*` (seed, reconcile) |

### FE (`client/my-app/src`)
| Nhóm | File |
|---|---|
| bỏ hẳn ✂ | `admin/AdminRiskPage.tsx`, `admin/api/risk.ts`, `admin/AdminRolesPage.tsx`, `account/TwoFactorSection.tsx`, trang tài khoản phụ, route tương ứng trong `app/routes.tsx` và menu `AdminLayout.tsx` |
| account / auth | `ProfilePage`, `LoginPage` (bỏ bước TOTP), `RegisterPage`, `RegisterSellerPage` |
| admin | `AdminCampaignForm`, `AdminCampaignsPage` (bỏ slot), `AdminCatalogPage`, `AdminCategoryAttributes`, `AdminDashboardPage`, `AdminModerationPage`, `AdminOrderDetails`, `AdminOrdersPage`, `AdminReturnDetailPage`, `AdminReturnsPage`, `AdminShipmentDetails`, `AdminShopsPage`, `AdminWithdrawalsPage`, `SellerApplicationsPanel`, `UsersPage` |
| catalog | `ProductCard`, `ProductDetailPage`, `ProductFilter`, `AttributeFilter`, `ProductsPage` |
| checkout / orders | `CartPage`, `CheckoutResultPage`, `useCart`, `guestCart`, `OrderDetailPage`, `OrderTotals`, `OrderVerifyPage`, `OrdersPage`, `ShipmentMap`, `ShipmentTracking`, `shipmentJourney` |
| returns / reviews | `BuyerReturnPanel`, `RefundStatus`, `ReviewSection` |
| chat / notifications | `ChatPage`, `useChatInbox`, `NotificationDropdown`, `NotificationsPage`, `notifications/lib/notification.ts` |
| events / feed / home / storefront | `CampaignEvent`, `FlashSalePage`, `BogoPage`, `VoucherPage`, feed (13 file), `CategorySidebar`, `FeaturedShopsSection`, `ShopFrontPage`, `ShopsPage` |
| seller | `ProductFormPage`, `ProductAttributesEditor`, `SellerCatalogPage`, `SellerProductsPage`, `SellerInventoryPage`, `SellerOrdersPage`, `SellerOrderDetailPage`, `ShipmentPanel`, `printOrders`, `SellerMarketingPage`, `SellerCampaignsPage`, `SellerPostComposer`, `SellerPostsPage`, `SellerReturnsPage`, `SellerFinancePage`, `SellerShopSettingsPage`, `SellerHeader`, `SellerOnboardingChecklist`, `CustomerProfileCard`, `RevenueBars`, `SellerAiPage` |
| dùng chung | `api/hooks.ts`, `shared/lib/format.ts`; sinh lại `src/api/generated/*` bằng orval sau khi BE xong |

## 5. Migrate dữ liệu cũ → mới

Viết **một migration SQL tay** (`prisma migrate dev --create-only`, rồi tự viết nội dung), chạy trong một transaction. Thứ tự:

0. **Sao lưu:** `pg_dump` vào `_backup/`.
1. **Kiểm tra trước khi chạy** (chỉ đọc). Có dòng nào trả về thì phải xử lý trước:
   - Đơn trùng: `SELECT "userId","checkoutKey","createdById",count(*) FROM "Order" WHERE "checkoutKey" IS NOT NULL GROUP BY 1,2,3 HAVING count(*)>1`
   - Giao dịch ví trùng: `SELECT type,"referenceType","referenceId",count(*) FROM "WalletTransaction" WHERE "referenceId" IS NOT NULL GROUP BY 1,2,3 HAVING count(*)>1`
   - Mất chủ: `Product`/`Order` có `createdById IS NULL`
   - Đăng ký chiến dịch trùng sau khi bỏ slot: `SELECT r."campaignId",r."skuId",count(*) FROM "CampaignRegistration" r GROUP BY 1,2 HAVING count(*)>1`
   - Mã giao dịch trùng sau khi gộp: `providerPaymentId` của dòng này trùng `bankReference` của dòng khác
   - Email trùng trong `User`
2. **Vai trò:** tạo enum `UserRole`, thêm `User.role`, backfill từ `Role.name` (ADMIN → ADMIN, SELLER → SELLER, còn lại → BUYER). Tài khoản phụ (`parentSellerId` khác null): xem mục 7.
3. **Tách Shop:** tạo bảng `Shop`. `INSERT` một dòng cho mỗi user SELLER, `LEFT JOIN ShopSetting`, với `name = coalesce(shopName, name)`, `pickupAddress = coalesce(ss.pickupAddress, u.address)`, `applicationStatus = coalesce(sellerApplicationStatus, 'APPROVED')` (seller cũ không có hồ sơ thì coi là đã duyệt), `autoReplyMessage = CASE WHEN autoReplyEnabled THEN autoReplyMessage END`, các cột payout, `vacationMode`, `logo`, `banner`, `description`.
4. **`createdById` → `sellerId`:** thêm `sellerId` vào Product, Order, Promotion rồi `UPDATE … SET "sellerId" = "createdById"`, sau đó `SET NOT NULL` và tạo FK. `Campaign.createdById` bỏ luôn. `ReturnRequest.shopId`, `Shipment.shopId`, `CampaignRegistration.sellerId` đều đã là User.id của seller: đổi tên thành `sellerId`.
5. **Translation → cột chính:** `UPDATE "Product" p SET name = t.name, description = t.description FROM "ProductTranslation" t JOIN "Language" l ON l.id = t."languageId" AND l.code = 'vi' WHERE t."productId" = p.id AND t."deletedAt" IS NULL`. Làm tương tự cho Category và Brand. Bản ghi không có bản `vi` thì lấy bản dịch đầu tiên.
6. **Thuộc tính → Json:**
   - `Category.attributes = (SELECT jsonb_agg(jsonb_build_object('code',code,'name',name,'type',type,'options',options,'unit',unit) ORDER BY "sortOrder") FROM "CategoryAttribute" WHERE "categoryId" = c.id AND "deletedAt" IS NULL)`
   - `Product.attributes = jsonb_object_agg(a.code, coalesce(to_jsonb(v."valueOption"), to_jsonb(v."valueText"), to_jsonb(v."valueNumber"), to_jsonb(v."valueBool")))`
7. **SKU / OrderItem:** `SKU.image = images->>0`. Đổi tên bảng `ProductSKUSnapshot` thành `OrderItem`, giữ nguyên `id` để `ReturnItem.snapshotId` đổi tên thành `orderItemId` mà không cần map lại. `image = images->>0`.
8. **Order:**
   - Tiền: `subtotal = itemsSubtotal`, `discount = productDiscount + comboDiscount + voucherDiscount`, `shippingFee = shippingFee - shippingDiscount`, `total = totalAmount`. Kiểm tra lại: `total = subtotal - discount + shippingFee` cho mọi đơn.
   - Địa chỉ giao đang null (đơn cũ): backfill `''` hoặc lấy từ địa chỉ mặc định của user, vì v2 bắt buộc có (xem mục 7).
   - **Gộp Shipment:** `UPDATE "Order" o SET carrier = s.provider, "trackingCode" = s."trackingCode", "shipmentStatus" = CASE s.status WHEN 'RETURNING' THEN 'FAILED' ELSE s.status END, "shipmentEvents" = s.events FROM "Shipment" s WHERE s."orderId" = o.id`.
   - Sau đó tạo `@@unique([userId, checkoutKey, sellerId])`.
9. **OrderHistory:** `status = newStatus`, `actor = actorType`, `note = concat_ws(' — ', reason, note)`.
10. **PaymentIntent:**
    - `method`: map từ `provider` (`vnpay` → VNPAY, `vietqr`/`sepay` → VIETQR), hoặc lấy từ `Order.paymentMethod` của đơn gắn với intent.
    - `providerRef = coalesce("providerPaymentId", "bankReference")`.
    - `checkout = jsonb_build_object('items', (jsonb_agg các dòng PaymentIntentItem), 'quote', pricing, 'shipping', jsonb_build_object('name', "shippingName", 'phone', "shippingPhone", 'address', "shippingAddress"), 'voucherCodes', to_jsonb(string_to_array("voucherCode", ',')))`.
11. **Promotion:**
    - `discountValue = CASE WHEN "discountType" = 'AMOUNT' THEN "discountAmount" ELSE round("discountPercent") END`.
    - `combo = jsonb_build_object('type', "comboType", 'buyQty', "comboBuyQty", 'getQty', "comboGetQty", 'percent', round("comboPercent"), 'price', "comboPrice")` cho dòng COMBO.
    - `campaignId = (SELECT "campaignId" FROM "CampaignSlot" WHERE id = "campaignSlotId")`.
    - `isActive = false` cho dòng `deletedAt IS NOT NULL`.
12. **Gộp CampaignSlot:**
    - `CampaignRegistration.campaignId` đã có sẵn.
    - Với mỗi `(campaignId, skuId)` trùng: giữ một dòng theo ưu tiên APPROVED > PENDING > còn lại, rồi lấy dòng mới nhất. Các dòng khác **xóa** (xem mục 7).
    - `Campaign.startAt/endAt` giữ nguyên, vì vốn đã là khung bao các slot.
    - `registerEndAt` giữ nguyên, bỏ `registerStartAt`.
13. **RefundRecord:**
    - Dòng có `returnId`: `ReturnRequest.refundRef = reference`, `refundedAt = paidAt` của bản ghi PAID mới nhất.
    - Dòng không có `returnId` (hoàn tiền khi hủy đơn đã thanh toán): `PaymentIntent.refundedAt = paidAt`.
    - Return có nhiều bản ghi: cộng dồn để kiểm tra với `refundAmount` trước khi bỏ bảng.
14. **Message / Notification / Withdrawal:**
    - Message: `senderId = fromUserId`, `attachment = jsonb_strip_nulls(jsonb_build_object('imageUrl', "imageUrl", 'voucherCode', "voucherCode", 'productId', "productId"))` (null nếu rỗng).
    - Notification: `link` theo `referenceType` (ORDER → `/orders/<id>`, PRODUCT → `/products/<id>`, WITHDRAWAL/WALLET → `/seller/finance`, REVIEW → `/products/<id>#reviews`).
    - Withdrawal: `note = coalesce("failureReason", note)`.
15. **WalletTransaction / InventoryMovement:** đổi tên `referenceType/referenceId` thành `refType/refId`, rồi tạo `@@unique([type, refType, refId])` cho ví.
16. **Dọn:** drop các bảng Language, *Translation, Role, Permission, ShopSetting, PaymentEvent, PaymentIntentItem, Shipment, RiskCase, CategoryAttribute, ProductAttributeValue, CampaignSlot, RefundRecord. Drop các cột cũ và các enum bỏ. Bỏ giá trị `RETURNING` của `ShipmentStatus` bằng cách tạo enum mới rồi `ALTER COLUMN … TYPE … USING`.
17. **Sau migrate:** chạy `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code`. Phải ra "No difference". Chạy thêm `scripts/reconcile-wallets.mjs` và `scripts/reconcile-inventory.mjs`.

**Thứ tự làm code:** schema → migration → sửa domain/repositories → modules BE (identity → catalog → ordering/payment → logistics → marketing → finance → còn lại) → `tsc` 0 lỗi → xuất OpenAPI → orval → FE.

## 6. Giữ nguyên theo giới hạn cứng

Order, OrderItem, SKU.stock, InventoryMovement (unique theo sự kiện), WalletTransaction (unique mới), PromotionRedemption, FlashSaleItem (unique promotionId + skuId, `sold <= quota`), SellerFollow (unique), CampaignRegistration (unique). Tiền là Int, ví là BigInt. Giảm `%` đổi từ Float sang Int.

## 7. Cần bạn quyết định

1. **Unique của Order:** đồng ý dùng `[userId, checkoutKey, sellerId]` không (mục 1)?
2. **Tài khoản phụ hiện có** (`parentSellerId` khác null): chuyển thành BUYER, khóa (BLOCKED), hay xóa?
3. **Product/Order có `createdById` null**, nếu bước 1 tìm thấy: gán cho shop nào, hay xóa?
4. **Địa chỉ giao trên Order:** v2 để bắt buộc (`String`). Giữ bắt buộc và backfill đơn cũ, hay để `String?` như cũ?
5. **Đăng ký chiến dịch trùng sau khi bỏ slot:** đồng ý xóa các dòng thừa không?
6. **Migrate hay seed lại:** DB hiện là dữ liệu demo. Có thể `prisma migrate reset` rồi seed lại bằng `seed.ts` viết theo v2. Cách này nhanh hơn nhiều so với 17 bước trên, nhưng ảnh/video demo Pinterest phải được seed lại từ `tools/demo-assets` và `uploads/`, mình sẽ kiểm tra không mất trước khi reset. Chọn migrate hay seed lại?
7. **Tổng field còn 381 (mục tiêu ~300):** có muốn bỏ một số relation (foreign key) không thiết yếu để về gần 300 không, ví dụ `PromotionRedemption → Order/PaymentIntent/FlashSaleItem`, `Message.sender`, `CampaignRegistration → Promotion`? Đổi lại DB không còn chặn id rác ở các cột đó.

---

## Triển khai

Migration: `server/prisma/migrations/20261118000000_db_v2/migration.sql`.
Migration này chuyển dữ liệu cũ sang schema mới, không seed lại.

### Cách chạy trên máy dev (Windows)

1. **Backup trước**:
   ```
   pg_dump -Fc -d <DATABASE_URL> -f backup_before_v2.dump
   ```
2. Trong thư mục `server/`, chạy:
   ```
   npx prisma migrate deploy
   npx prisma generate
   ```
3. Trong thư mục `client/my-app`, chạy `npm run api:gen` nếu đã sửa BE.
4. Schema cũ được giữ nguyên ở schema `v1_backup`. Sau khi kiểm tra ổn, xóa bằng:
   ```
   DROP SCHEMA v1_backup CASCADE;
   ```

### Migration làm những gì

Toàn bộ migration nằm trong một transaction, chạy theo thứ tự:

1. Đổi tên schema `public` thành `v1_backup`.
2. Tạo `public` mới với DDL v2.
3. `INSERT … SELECT` dữ liệu từ `v1_backup`.
4. Đặt lại các sequence.
5. Chạy các bước kiểm tra:
   - số dòng khớp;
   - `total = subtotal - discount + shippingFee`;
   - mọi SELLER đều có Shop.
6. Tạo FK.

Kiểm tra nào lỗi thì cả migration rollback.

### Quy tắc chuyển dữ liệu

- **Role**: chuyển thành enum. Sub-account và user đã soft-delete thành BUYER/BLOCKED.
- **Shop**: tạo từ User + ShopSetting.
- **Tên**: tên sản phẩm, danh mục và thương hiệu lấy từ bản dịch `vi`.
- **Thuộc tính**: lưu dạng Json. `Category.attributes` lấy từ CategoryAttribute, `Product.attributes` lấy từ ProductAttributeValue.
- **Sản phẩm mồ côi** (không có seller): gán cho admin, ẩn đi và soft-delete.
- **Order**:
  - gộp Shipment vào Order;
  - trạng thái RETURNING thành FAILED;
  - seller của order lấy theo dòng hàng đầu tiên.
- **ReturnRequest**:
  - refundRef/refundedAt lấy từ RefundRecord ở trạng thái PAID;
  - khiếu nại của shop có tiền tố `Shop khiếu nại: `.
- **SellerPost**: gộp productIds. Bài hẹn giờ trong tương lai bị soft-delete.
- **BackgroundJob**: job thuộc loại đã bỏ chuyển sang DEAD.

### Đã kiểm tra

- `psql` trên bản sao DB thật.
- Giả lập `migrate deploy` có lịch sử migration.
- Cài mới từ đầu kèm seed (`prisma/seed.ts`, `initialScript/init.ts`). Tài khoản admin/minh/seller, mật khẩu `123456`.
- BE: tsc 0 lỗi, eslint sạch.
- FE: tsc, vite build và eslint đều sạch.
- Smoke test: 364 GET với 4 role, không có lỗi 5xx.
- Contract test: response khớp OpenAPI, 0 lệch.
- Flow mua/bán, voucher, VNPAY/VietQR, đăng ký seller, campaign, rút tiền, bài đăng: toàn bộ OK.

### ⚠ Tính năng mất (theo spec v2)

| Khu vực | Bị bỏ |
|---|---|
| Phân quyền | Bảng Role/Permission, trang Roles, sub-account seller |
| Bảo mật | 2FA (TOTP) |
| Rủi ro | Module Risk / COD risk |
| Đa ngôn ngữ | Bảng translation (nội dung chỉ còn tiếng Việt); BE bỏ dịch theo `Accept-Language`, thông báo lỗi chỉ tiếng Việt. **UI đa ngôn ngữ chuyển hẳn về FE (react-i18next, `src/locales`).** |
| Hồ sơ | gender, dob |
| Sản phẩm | draft, hẹn giờ publish, virtualPrice, nhiều ảnh (còn 1 ảnh), mô tả brand/category |
| SKU | sellerSku, weight, ngưỡng tồn kho |
| Đơn hàng | ghi chú của seller, hiển thị mã voucher trên đơn |
| Vận chuyển | Bảng Shipment riêng (đã gộp vào Order), trạng thái RETURNING |
| Đổi trả | sellerNote, approvedAt, receivedAt, ảnh khiếu nại của shop |
| Campaign | description, giới hạn, categoryIds, maxPrice, slots, registerStartAt |
| Bài đăng | type, pin, hẹn giờ, thống kê click/đơn |
| Tài chính | withdrawal paidAt/failureReason, payment failureReason |

Thanh toán vẫn chỉ có VNPAY và VietQR.
