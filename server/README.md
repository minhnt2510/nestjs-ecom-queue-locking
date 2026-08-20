# sàn. — Server (NestJS)

Backend của nền tảng thương mại điện tử **sàn.** — khóa luận tốt nghiệp.
Xây dựng trên NestJS 11, Prisma 7 (PostgreSQL), Zod (validate + serialize) và JWT.

## Công nghệ

- **NestJS 11** + TypeScript, kiến trúc module theo route (`src/routes/*`)
- **Prisma 7** với PostgreSQL, quản lý migration (`prisma/migrations`)
- **nestjs-zod**: validate mọi input bằng DTO Zod + interceptor serialize response
- **JWT** access (15m) + refresh token (7d) lưu DB, rotation khi refresh
- **Google OAuth**, **OTP qua email** (Resend + React Email), **TOTP 2FA** (otplib)
- Swagger/OpenAPI tự động (`/swagger`), generate client FE bằng orval

## Chức năng chính

| Phân hệ | Tính năng |
|---|---|
| Auth | Đăng ký, đăng nhập, refresh rotation, logout, Google OAuth, OTP email, quên/đổi mật khẩu, 2FA TOTP, khóa tài khoản, device tracking, tự đăng ký kênh bán |
| Catalog | Thương hiệu & danh mục (đa ngôn ngữ, soft delete), sản phẩm (SKU, variant/option, SKU tự sinh, ảnh, filter/sort/pagination) |
| Mua bán | Giỏ hàng gom theo shop, đặt hàng (snapshot kèm số lượng, thông tin giao hàng, trừ stock), hủy/trả hoàn kho, luồng trạng thái đơn (xác nhận → lấy hàng → giao → đã giao/trả/hủy) |
| Đánh giá | Chỉ người đã nhận hàng được đánh giá, chống trùng, phân bố sao, xóa |
| Wishlist | Thêm/xóa sản phẩm yêu thích (unique user+product) |
| Media | Upload file local + S3 (lazy config), presigned URL |
| Phân quyền | Role (ADMIN/SELLER/USER) + Permission theo path/method + guard kiểm tra qua cache |
| Email | Xác nhận đơn hàng, thông báo trạng thái đơn (lazy nếu chưa cấu hình Resend) |

## Cài đặt & chạy

```bash
npm install                 # + prisma generate (postinstall)
cp .env.example .env        # điền DATABASE_URL, JWT_SECRET...
npx prisma migrate dev      # áp migration (hoặc: node scripts/apply-migration.mjs)
npm run start:dev           # watch mode, mặc định :3000
```

## Seed dữ liệu demo

```bash
# Biên dịch script sang dist rồi chạy (môi trường sandbox không dùng được tsx/esbuild)
npx tsc scripts/seed-demo.ts --outDir dist --module nodenext --moduleResolution nodenext \
  --target ES2023 --esModuleInterop --skipLibCheck --declaration false --sourceMap false \
  --incremental false --experimentalDecorators --emitDecoratorMetadata --types node
node dist/scripts/seed-demo.js
```

Seed tạo: 15 thương hiệu, 20 danh mục, ~53 sản phẩm có ảnh thật, 70+ đánh giá,
~60 đơn hàng lịch sử (biểu đồ doanh thu), seller demo, permission đầy đủ.
**Idempotent** — chạy lại an toàn.

Tài khoản demo (mật khẩu `123456`):

| Email | Vai trò |
|---|---|
| admin@test.com | ADMIN |
| seller@test.com | SELLER (shop "Seller A") |
| minh@test.com | USER (có đơn đã giao → đánh giá được) |

## Tiện ích

- `npm run swagger:export` — xuất `openapi.json` (FE dùng orval sinh hooks)
- `scripts/seed-demo.ts` — seed dữ liệu demo
- `scripts/apply-migration.mjs` — áp migration thủ công (khi sandbox chặn prisma engine)
- `scripts/assign-admin-perms.ts` — đồng bộ mọi permission cho ADMIN
