# sàn. — Server (NestJS)

Backend của nền tảng thương mại điện tử **sàn.** — khóa luận tốt nghiệp.
Xây dựng trên NestJS 11, Prisma 7 (PostgreSQL), Zod (validate + serialize) và JWT.

## Công nghệ

- **NestJS 11** + TypeScript
- **Prisma 7** với PostgreSQL (45 bảng, migration trong `prisma/migrations`)
- **nestjs-zod**: validate input bằng DTO Zod + serialize response
- **JWT** access (15 phút) + refresh token (7 ngày) lưu DB, xoay vòng khi refresh
- **Google OAuth**, **OTP qua email** (Resend / SMTP), **TOTP 2FA** (otplib)
- Thanh toán **VNPAY** và **VietQR**
- Swagger/OpenAPI (`/swagger`), FE sinh client bằng orval

## Cấu trúc `src/`

```
src/
├── main.ts, app.module.ts
├── core/      # hạ tầng dùng chung: config, prisma, guards, decorators, filters, pipes, messages (thông báo tiếng Việt), mail, jobs, events, swagger
├── domain/    # nghiệp vụ lõi nhiều module cùng dùng: repositories, pricing, inventory, shipping, orders, catalog
├── common/    # hằng số và hàm tiện ích thuần
└── modules/   # mỗi nhóm nghiệp vụ một thư mục, bên trong là các module NestJS
    ├── identity/       auth, user, profile, access-control, sub-account
    ├── catalog/        product, category, brand, inventory, review, wishlist, bulk
    ├── ordering/       cart, order, payment, address
    ├── logistics/      shipping, fulfillment, returns
    ├── marketing/      promotion, campaign, social
    ├── finance/        wallet, analytics, risk
    ├── shop/           settings, page, customers, performance
    ├── communication/  chat, notification
    ├── ai/             core, buyer-assistant, seller-assistant
    └── platform/       media, language, jobs, health
```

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
docker compose up -d        # PostgreSQL cho dev
cp .env.example .env        # điền JWT_SECRET...
npm ci                      # kèm prisma generate (postinstall)
npx prisma migrate deploy   # áp toàn bộ migration
npm run db:seed             # dữ liệu mẫu, tài khoản ghi ở đầu prisma/seed.ts
npm run start:dev           # watch mode, mặc định :3000
```

## Lệnh thường dùng

- `npm run lint` — ESLint (kèm `--fix`)
- `npm run build` — biên dịch ra `dist/`
- `npm run swagger:export` — xuất `openapi.json` (chạy sau `npm run build`)
- `npx tsx scripts/<tên>.ts` — các script dữ liệu demo (`polish-catalog`, `seed-demo-reviews`, `apply-local-assets`)
- `node scripts/reconcile-inventory.mjs`, `node scripts/reconcile-wallets.mjs` — đối soát tồn kho / ví
