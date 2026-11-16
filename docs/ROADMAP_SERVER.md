# Roadmap xây dựng dự án — Chương 6: Auth, Chương 7: Language, Chương 8: Prisma Migrate

> Tài liệu này map từng bài giảng với trạng thái code hiện tại và kế hoạch triển khai,
> giúp đọc được luồng dự án trong lúc code được build dần.

---

## 1. Trạng thái theo bài giảng

| Bài | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 43 | Tránh lỗi TypeScript | ✅ | Import dùng đuôi `.js`, `verbatimModuleSyntax` |
| 44 | Tạo Shared Module | ✅ | `src/shared` là `@Global()` |
| 45 | Script seed data | ✅ | `initialScript/init.ts` |
| 46 | Cache clientRoleId khi register | ✅ | `RolesService.getClientRoleId()` |
| 47 | Zod Validation + Serialization | ✅ | `nestjs-zod` global pipe + interceptor |
| 48 | CatchEverythingFilter | ✅ | Global filter trong `main.ts` |
| 49 | Repository Pattern | ✅ | `src/shared/repositories/*` |
| 50–52 | OTP: flow, tạo code, verify | ✅ | `OtpService` + `VerificationCodeRepository` |
| 53–57 | Gửi OTP qua Resend + React Email | ✅ | Giai đoạn 1 |
| 58–59 | Model Device + migrate | ✅ | Giai đoạn 2 |
| 60–64 | Login, IP/UserAgent, Refresh Token, Logout, @IsPublic | ✅ | Device + IP/UA + rotation + `@IsPublic` |
| 65–71 | Google OAuth 2.0 | ✅ | Giai đoạn 3 |
| 72–73 | Refactor error + i18n, fix roleName | ✅ | Giai đoạn 4 |
| 74 | Quên mật khẩu | ✅ | Giai đoạn 5 |
| 75–79 | 2FA | ✅ | Giai đoạn 6 |
| 80–82 | Language CRUD | ✅ | Giai đoạn 7 |
| 83–87 | Prisma migrate, partial unique index, custom migration | ✅ | Giai đoạn 8 |

---

## 2. Giai đoạn 1 — Email OTP (Bài 53–57)

**Mục tiêu:** OTP gửi thật qua email thay vì log console.

| Bước | Việc cần làm | Files |
|---|---|---|
| 53 | Cài `resend`, tạo `MailService` (shared/services) | `src/shared/services/mail.service.ts`, `.env` thêm `RESEND_API_KEY` |
| 55 | Gửi email template HTML thuần (string) | `MailService` |
| 56–57 | Cài `react-email` + `@react-email/components`, tạo component `OtpEmail.tsx`, render bằng `render()` rồi gửi | `src/emails/` (hoặc `mailer/templates/`) |

**Điểm nối code:** `OtpService.sendOtp()` hiện chỉ `logger.log(code)` → thay bằng `MailService.sendOtpEmail(email, code, type)`.

**Cấu hình:** `.env`: `RESEND_API_KEY`, `EMAIL_FROM`.

---

## 3. Giai đoạn 2 — Login hoàn chỉnh (Bài 58–64)

### Bài 58: Thiết kế Auth — quyết định
- Access token (JWT, 15m) + Refresh token (JWT, 7d) **luu DB** (`RefreshToken` model, đã có).
- Device tracking cho refresh token.

### Bài 59: Thêm model `Device`
- `prisma/schema.prisma`: `Device { id, token (unique), userId, ip, userAgent, lastActiveAt, createdAt }`
- Relation: `User.devices Device[]`
- **Migrate** (xem giai đoạn 8): tạo migration thay vì `prisma db push`.
- Tạo `DeviceRepository` (shared/repositories).

### Bài 60–61: Login — ghi nhận thiết bị
- `AuthService.login()`: sau khi verify credential → kiểm tra device đã tồn tại (theo token) chưa; chưa thì tạo `Device` với `ip` + `userAgent`.
- Lấy IP/UserAgent: `@Req() request: Request` trong controller → `request.ip`, `request.headers['user-agent']` → truyền xuống service.

### Bài 63: Refresh Token hoàn chỉnh
- Flow: verify JWT refresh → check DB → xoá token cũ → tạo token mới (rotation).
- Cập nhật `TokenService` để nhận thêm `deviceId`/`userAgent` khi rotate.

### Bài 65: `@IsPublic` decorator
- `src/shared/decorators/is-public.decorator.ts`: `SetMetadata('isPublic', true)`.
- Guard (khi có) sẽ đọc metadata qua `Reflector` để bỏ qua auth cho route công khai.

---

## 4. Giai đoạn 3 — Google OAuth (Bài 66–71)

| Bước | Việc cần làm |
|---|---|
| 66–67 | Tạo project trên Google Console Cloud, lấy Client ID/Secret |
| 68 | Dùng `googleapis` tạo **Authorized URL** (OAuth2Client → `generateAuthUrl`), redirect về `/auth/google/callback` |
| 70 | Route callback: exchange code → lấy profile (email, name, avatar) → upsert user theo email (password rỗng/mark `googleId`) → tạo token như login thường → redirect FE với token |
| 71 | Cấu hình production (authorized domain, redirect URI công khai) |

**Dependencies mới:** `googleapis`. **.env:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `FRONTEND_URL`.

---

## 5. Giai đoạn 4 — Error & i18n (Bài 72–73)

- **Bài 48 bổ sung:** tạo `CatchEverythingFilter` (shared/filters), register global trong `main.ts` (`app.useGlobalFilters`) — bắt mọi exception, log chi tiết, trả response thống nhất.
- **i18n:** tách message lỗi ra map ngôn ngữ (`vi`/`en`), `MessageService` hoặc thư mục `shared/messages`.
- **Bài 73:** fix bug truyền sai `roleName` khi tạo token — khi tạo access token phải lấy `role.name` của user (join `Role`), không hardcode.

---

## 6. Giai đoạn 5 — Quên mật khẩu (Bài 74)

```
POST /auth/forgot-password { email }
  → kiểm tra user tồn tại
  → tạo OTP type PASSWORD_RESET (tái sử dụng OtpService)
  → gửi email (MailService)

POST /auth/reset-password { email, code, newPassword }
  → verify OTP (OtpService.verifyOtp)
  → hash password mới → UserRepository.updatePassword
  → xoá mọi refresh token của user (bắt đăng nhập lại)
```

**Files:** `dto/forgot-password.dto.ts`, `auth.service.ts` (2 method mới), controller +2 route.

---

## 7. Giai đoạn 6 — 2FA (Bài 75–79)

| Bài | Nội dung |
|---|---|
| 76 | Schema: `User.totpSecret` (đã có sẵn trong schema), `VerificationCodeType` thêm `TWO_FACTOR`; DTO mới |
| 77 | Tạo mã 2FA: dùng lib OTP (vd `otplib`) — `generateSecret` → lưu `totpSecret` → trả `otpauth://` URI để user quét QR |
| 78 | Login 2 bước: nếu user bật 2FA → login trả `requiresTwoFactor: true` → client gửi code → verify qua TOTP → mới cấp token |
| 79 | Tắt 2FA: yêu cầu nhập mã TOTP hiện tại để xác nhận → xoá `totpSecret` |

**Dependencies mới:** `otplib` (TOTP). **Lưu ý:** 2FA chỉ bật sau khi user xác minh mã bằng cách nhập lại code.

---

## 8. Giai đoạn 7 — Language CRUD (Bài 80–82)

- **Bài 80:** tối ưu schema — thêm index cho `deletedAt` (partial index cho soft-delete query: `@@index([deletedAt])`), bỏ field thừa nếu có.
- **Bài 81–82:** module mới theo pattern chuẩn:

```
src/routes/languages/
├── languages.module.ts
├── languages.controller.ts   # GET /languages (list, chưa xoá mềm), POST, PATCH, DELETE (soft)
├── languages.service.ts      # soft-delete: update deletedAt, query luôn filter deletedAt = null
├── dto/language.dto.ts       # CreateLanguageDto, UpdateLanguageDto (nestjs-zod)
└── languages.repository.ts?  # hoặc dùng BaseRepository + PrismaService
```

- Audit: set `createdById`/`updatedById` từ user hiện tại (guard auth).

---

## 9. Giai đoạn 8 — Prisma Migrate (Bài 83–87)

| Bài | Nội dung |
|---|---|
| 83 | Vấn đề `prisma db push` (không sinh migration, dễ drift) → chuyển sang migrate |
| 84 | Chuyển đổi: `prisma migrate dev --name <tên>` — tạo migration từ schema hiện tại |
| 85 | Partial unique index: SQL thủ công trong migration (vd `CREATE UNIQUE INDEX ... WHERE deleted_at IS NULL`) |
| 86 | Custom migration: sửa file SQL migration bằng tay cho logic DB đặc thù |
| 87 | Fix lỗi "migration modified after applied" — không sửa file migration đã apply; thêm `deletedById` vào schema |

**Quy tắc quan trọng:**
- Không sửa migration đã apply (lỗi checksum).
- Mỗi thay đổi schema = 1 migration mới (`prisma migrate dev`).
- Migration mới có thể chỉnh SQL bằng tay trước khi `migrate dev` apply (dùng `--create-only`).

---

## 10. Quy ước code

- Pattern mỗi module: `controller / service / dto / repo` — controller thin, logic ở service.
- Import Prisma v7 dùng đuôi `.js` (`generated/prisma/client.js`).
- Validate mọi input bằng `createZodDto`; response dùng `@ZodSerializerDto`.
- Không try-catch dàn trải — để filter/exception handler xử lý.
- Không cài dependency mới nếu không cần thiết.

## 11. Giai đoạn 9 — Role-Permission (Chương 9, ~2h13)

> ✅ HOÀN THÀNH: đã thực hiện tới hết Profile theo yêu cầu

| Bước | Nội dung | Files |
|---|---|---|
| 88–92 | CRUD Role (list/create/update/delete mềm) | `src/routes/roles/` theo pattern chuẩn + `RoleRepository` mở rộng |
| 93–95 | CRUD Permission (path + method) | `src/routes/permissions/`, model `Permission` đã có sẵn |
| 96–98 | Gán permission cho role (junction `PermissionsRole`) | `POST /roles/:id/permissions` |
| 99–101 | AuthGuard + PermissionGuard + `@RequirePermissions`, cache permission theo role | `src/shared/guards/`, `src/shared/decorators/` |

**Điểm nối:** `User.roleId` → `Role.permissions[]` → guard kiểm tra permission name trước mỗi route.

---

## 12. Giai đoạn 10 — Profile (Chương 10, Bài 102–104)

> ✅ HOÀN THÀNH

| Bài | Nội dung |
|---|---|
| 102–103 | `GET/PUT /profile` (thông tin user hiện tại, cập nhật name/phone/avatar), translations theo ngôn ngữ (`UserTranslation` — address, description) |
| 104 | Fix error message api role + refactor một số file auth |

**Files:** `src/routes/profile/` (controller/service/dto), `@CurrentUser` decorator.

---

## 13. Kế hoạch (Chương 12–14) — đã thêm vào plan, chưa triển khai

> Trạng thái theo dõi trong TaskList (task #18/#19/#17). Dịch vụ ngoài (AWS S3...)
> → user tự thêm `.env`; code dùng lazy-init để app không crash khi thiếu env.

### Chương 12 — Media (2:04:59) — ✅ HOÀN THÀNH (task #18)

| Bài | Nội dung | Trạng thái |
|---|---|---|
| 110 | Upload single file | ✅ |
| 111 | File validation (type/extension/5MB) | ✅ |
| 112 | Upload array of files + serve static | ✅ |
| 113 | Tạo & kết nối AWS S3 | ✅ code (chờ user thêm env) |
| 114 | Upload file lên S3 | ✅ code (chờ user thêm env) |
| 115 | Fix bug upload file nhưng không xóa file | ✅ `deleteFile()` trong MediaService |
| 116 | Upload file với Presigned URL | ✅ code (chờ user thêm env) |
| 117 | React upload file với presigned url | ⏭ ngoài scope (frontend) |
| 118 | Validate file khi dùng presign url | ✅ |
| 119 | Dùng S3 Storage của VN Data | ⏭ thay endpoint region khi cần |

### Chương 13 — Product (4:37:57) — ✅ HOÀN THÀNH (task #19)

> Quyết định Bài 121 (NestJS i18n): giữ MessageService tùy chỉnh (vi/en) + model translation trong DB
> (pattern UserTranslation) — không cài nestjs-i18n (tránh dependency mới, đúng quy ước dự án).

| Bài | Nội dung | Trạng thái |
|---|---|---|
| 120 | CRUD Brand + Brand Translation | ✅ |
| 121 | Đa ngôn ngữ với NestJS i18n | ✅ (giữ MessageService + DB translation) |
| 122 | CRUD Category + Category Translation | ✅ |
| 123 | Migrate Product (thêm `isPublic`, `sku` @unique, index) | ✅ |
| 124 | Thuật toán generate SKU (`BRAND-CAT-000001`, util `sku.util.ts`) | ✅ |
| 125 | Model liên quan product (variants/options/skus/categories/brand) | ✅ |
| 126 | Khai báo type JSON trong Prisma (SKU.images) | ✅ (đã có sẵn) |
| 127 | Method findById + delete trong ProductRepo | ✅ |
| 128 | Method create trong ProductRepo (nested + optionRefs + $transaction) | ✅ |
| 129 | Method update trong ProductRepo (replace children theo section) | ✅ |
| 130 | Test CRUD API Product + cập nhật schema validate | ✅ |
| 131 | Auto-add permissions cho seller khi create | ✅ (`SELLER_PERMISSIONS`) |
| 132 | [P1] Refactor Product repo (tách `product.includes.ts`) | ✅ |
| 133 | [P2] Tách product ra product + manage product | ✅ (2 controllers) |
| 134 | Test API Product + fix bug isPublic | ✅ (public list filter `isPublic`) |
| 135 | Filter Product (brandId/categoryId/minPrice/maxPrice/keyword) | ✅ |
| 136 | orderBy + sortBy Product (sortBy=price\|createdAt, order=asc\|desc) | ✅ |

**Lưu ý:** seller sở hữu product qua `createdById`; ADMIN xem tất cả trong `/manage/products`. Update variants/skus = xóa-tạo lại; `skus` bắt buộc đi kèm `variants` (zod refine).

### Chương 14 — Cart & Order (3:03:44) — ✅ HOÀN THÀNH (task #17)

| Bài | Nội dung | Trạng thái |
|---|---|---|
| 137 | Migrate CartItem + zod schema | ✅ |
| 138 | Repo/Service/Controller cho Cart | ✅ |
| 139 | Gom nhóm cartItem theo shop | ✅ |
| 140 | Cập nhật createdById của SKU | ✅ |
| 141 | Dùng Postgres function gom nhóm cartItem | ✅ |
| 142 | Migrate Order + ProductSKUSnapshot | ✅ |
| 143 | Fix bug thêm cùng sản phẩm vào cart + sắp xếp cartItem | ✅ |
| 144 | Model DTO error Order | ✅ |
| 145 | List order | ✅ |
| 146 | Tạo Order | ✅ |
| 147 | Detail + Cancel Order | ✅ |
| 148 | Validate cộng dồn quantity cartItem vượt stock | ✅ |

---

## 14. Checklist hoàn thành khóa Auth

- [x] OTP gửi email thật (Resend + React Email)
- [x] Model Device + ghi nhận IP/UserAgent khi login
- [x] Refresh token rotation + logout xoá token
- [x] `@IsPublic` + global filter (`CatchEverythingFilter`)
- [x] Google OAuth login
- [x] i18n error message + fix roleName trong token
- [x] Quên mật khẩu
- [x] 2FA (bật / xác thực khi login / tắt)
- [x] Language CRUD (soft delete)
- [x] Chuyển toàn bộ sang `prisma migrate` + partial unique index

> ✅ **Khóa Auth hoàn thành 100%** — tất cả các mục đã triển khai và test.
> Tiếp theo: Chương 12–14 (Media, Product, Cart & Order) — xem section 13.

> Kiến trúc & luồng dự án → xem file riêng: `docs/ARCHITECTURE.md` (Mermaid).

---

## 15. Phân vai hệ thống — UI theo role + đăng ký seller (ĐANG LÀM)

> Yêu cầu user: 3 vai ADMIN/SELLER/USER phải khác rõ trước mắt về UI; đăng ký làm seller là
> luồng riêng với nhiều thông tin chống lừa đảo (tên shop, CCCD, địa chỉ). Plan chi tiết:
> `C:\Users\DELL\.claude\plans\lovely-giggling-lerdorf.md`

### Vòng 1 — phân vai hệ thống (ĐÃ HOÀN THÀNH ✅)

| # | Task | Trạng thái | Ghi chú |
|---|---|---|---|
| 1 | Migration: `shopName`/`citizenId`/`address` vào User, prisma generate, seed seller demo | ✅ | Đã apply và seed đầy đủ |
| 2 | BE `POST auth/register-seller`: DTO 7 field required, gán role SELLER + SELLER_PERMISSIONS, trả token; expose `shopName` trong auth/profile/user DTO | ✅ | Đã hoàn thành |
| 3 | `cart.service.ts`: `shopName = createdBy.shopName ?? createdBy.name` | ✅ | Đã hoàn thành |
| 4 | Regen contract: `npm run swagger:export` → orval regen | ✅ | 74 paths đã export |
| 5 | FE trang `/register-seller`: 7 field, auto-login → `/seller`; RegisterPage link Đăng ký bán hàng | ✅ | Đã hoàn thành |
| 6 | AppShell phân vai: strip USER/guest "Kênh Người Bán", SELLER "Kênh bán" accent, dropdown badge vai + shopName, redirect theo vai | ✅ | Đã hoàn thành |
| 7 | FE `AdminLayout` sidebar (Tổng quan/Users/Danh mục/Rút tiền) | ✅ | Đã hoàn thành |
| 8 | Commit tiếng Việt theo quy tắc | ✅ | Đã commit sạch |

### Seller Centre — 8 module làm dần (T1–T7)

> Nguồn: prompt user cung cấp (toàn văn lưu trong memory `project_seller_centre.md`).

| # | Module | Nội dung chính | Trạng thái |
|---|---|---|---|
| T1 | Marketing | Voucher shop, Discount, Flash Sale shop, Combo/Bundle, quản lý + phân tích hiệu quả | ✅ Hoàn thành (`Promotion`, `SellerMarketingPage`) |
| T2 | Tài chính | Phí nền tảng 5% cố định; DELIVERED → credit doanh thu vào `Wallet` (trừ 5%), RETURNED từ DELIVERED → hoàn; rút tiền về ngân hàng (ADMIN duyệt APPROVED/REJECTED), summary/transactions, seller `/seller/finance` + admin `/admin/withdrawals` | ✅ Hoàn thành (`Wallet`, `SellerFinancePage`, `AdminWithdrawalsPage`) |
| T3 | Dữ liệu & hiệu suất | Doanh số, lượt xem, tỷ lệ chuyển đổi, top sản phẩm; fulfillment rate, tỷ lệ hủy/trả, rating; cảnh báo dưới target | ✅ Hoàn thành (`ProductView`, `SellerAnalyticsPage`) |
| T4 | Chat & CSKH | Chat buyer↔seller, gửi ảnh/voucher, lời mời đặt hàng; auto-reply, block; quản lý review | ✅ Hoàn thành (`Conversation`, `Message`, Socket.io, `ChatPage`) |
| T5 | Cài đặt shop | Thông tin shop, logo/banner, trang trí gian hàng, địa chỉ kho, kênh vận chuyển, giờ hoạt động, Vacation Mode, cài đặt chat/thông báo/thanh toán | ✅ Hoàn thành (`ShopSettings`) |
| T6 | Sub-account | Seller chính tạo tài khoản nhân viên: Admin/Merchandiser/Fulfillment/Finance/CS/KOL; giới hạn quyền theo module | ✅ Hoàn thành (`SubAccountModule`, `subAccount:*` permissions, `parentSellerId`) |
| T7 | Admin platform | Kiểm duyệt listing (vi phạm/hàng giả), khóa/mở shop (`User.status` BLOCKED + UI), campaign toàn sàn, phí sàn | ✅ Hoàn thành (`Product.moderationStatus`) |

---

## 16. Kết quả Rà soát (Audit Backend & Logic)

| Hạng mục | Vấn đề phát hiện | Giải pháp đề xuất | Trạng thái |
|---|---|---|---|
| **Finance Service** | `creditOrderRevenue(orderId)` chưa kiểm tra idempotency. Nếu `updateStatus(DELIVERED)` bị trigger nhiều lần, doanh thu sẽ bị cộng lặp. | Thêm kiểm tra giao dịch `WalletTransaction` với `referenceType='ORDER'` và `referenceId=orderId` trước khi cộng tiền. | ✅ Fixed |
| **Finance Service** | `refundOrderRevenue(orderId)` cũng thiếu idempotency — hoàn doanh thu 2 lần nếu trigger lặp. | Thêm kiểm tra tương tự với `type='REFUND'` trước khi trừ ví. | ✅ Fixed |
| **Order Controller** | `GET /orders/manage` (cho seller/admin) đang dùng chung `PERMISSIONS.order.read` với endpoint của người mua. | Đảm bảo tách biệt hoặc bổ sung `order:manage` trong danh sách quyền nếu cần kiểm soát chặt. | ✅ Fixed |
| **Profile Controller** | `updateProfileSchema` chưa cho phép seller cập nhật `shopName`. | Mở rộng schema cập nhật profile hỗ trợ `shopName` cho tài khoản SELLER. | ✅ Fixed |
| **User Service** | `toggleBlock` hardcode tiếng Việt thay vì dùng `messageService.t()`. | Thêm key `cannotBlockSelf` vào messages và dùng `messageService.t()`. | ✅ Fixed |
| **User Controller** | `PATCH /users/:id/block` nhận raw `{ block: boolean }` không qua Zod validation. | Tạo `BlockUserDto` và dùng `@ApiZodBody`. | ✅ Fixed |
| **UserRepository** | `updateProfile` thiếu `shopName`, `address`, `citizenId` trong type → `as any` ở service. | Mở rộng type signature + bỏ `as any`. | ✅ Fixed |
| **ManageProductController** | `ModerateProductDto` định nghĩa inline trong controller thay vì trong file DTO. | Chuyển vào `product.dto.ts`. | ✅ Fixed |
| **Controllers (chat, review)** | `@CurrentUser() user?: AuthUser` + `user!` assertion không nhất quán. | Đổi thành `user: AuthUser`, bỏ `!`. | ✅ Fixed |
| **Order Repository** | `createOrder` kiểm tra tồn kho và trừ kho trong cùng `$transaction`. | ✅ An toàn, voucher tăng `usedCount` đúng logic. | ✅ OK |

---

## 17. Rà soát USER role (2026-09-01)

| Hạng mục | Vấn đề | Giải pháp | Trạng thái |
|---|---|---|---|
| **USER permissions** | Seed chỉ gán `cart:*` và `order:*` cho USER → thiếu `wishlist:*` và `review:*` → user không dùng được wishlist/review | Thêm `USER_PERMISSIONS` constant; seed dùng list cụ thể thay filter `startsWith` | ✅ Fixed |
| **Order filter** | `GET /buyer/orders` không có filter status → FE phải filter client-side toàn bộ đơn | Thêm `?status=` query param qua controller → service → repo | ✅ Fixed |
| **Order history DTO** | `orderResponseSchema` thiếu `history` field dù repo đã include → FE không nhận được lịch sử trạng thái | Thêm `orderHistorySchema` và `history` vào `OrderResponseDto` | ✅ Fixed |
| **Profile DTO** | `ProfileResponseDto` chỉ trả `roleId`, thiếu `role.name` → FE phải join thêm request | Thêm `role: { id, name }` vào schema | ✅ Fixed |
