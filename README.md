# Vendaria — sàn thương mại điện tử nhiều người bán (khóa luận tốt nghiệp)

| Thư mục | Nội dung |
|---|---|
| `server/` | Backend NestJS 11 + Prisma 7 + PostgreSQL 16 |
| `client/my-app/` | Frontend React 19 + Vite + Tailwind 4 + TanStack Query |
| `deploy/` | Chạy cả hệ thống bằng Docker Compose (database, backend, frontend, HTTPS qua Caddy) |
| `docs/` | Tài liệu thiết kế |
| `tools/demo-assets/` | Script tải ảnh / video demo |

## Chạy trên máy cá nhân

Cần Node 24 và Docker (chỉ để chạy PostgreSQL).

```bash
# 1. Database
cd server
docker compose up -d

# 2. Backend — http://localhost:3000, Swagger ở /swagger
cp .env.example .env            # điền JWT_SECRET (≥ 32 ký tự)
npm ci
npx prisma migrate deploy       # tạo 45 bảng
npm run db:seed                 # dữ liệu mẫu + tài khoản (xem đầu file prisma/seed.ts)
npm run start:dev

# 3. Frontend — http://localhost:5173
cd ../client/my-app
cp .env.example .env
npm ci
npm run dev
```

Ảnh và video demo nằm ở `client/my-app/public/uploads` (có trong git) và `server/uploads`
(không nằm trong git — giữ nguyên thư mục này khi chuyển máy).

## Chạy toàn bộ bằng Docker

```bash
cd deploy
cp .env.example .env                 # WEB_DOMAIN, API_DOMAIN, POSTGRES_PASSWORD
cp server.env.example server.env     # JWT_SECRET, khóa VNPAY / VietQR / AI...
docker compose up -d --build
```

## Kiểm tra trước khi commit

```bash
cd server        && npm run lint && npx tsc --noEmit && npm run build
cd client/my-app && npm run lint && npm run build
```

## Đồng bộ API giữa backend và frontend

```bash
cd server        && npm run build && npm run swagger:export   # ghi server/openapi.json
cd client/my-app && npm run api:gen                           # sinh lại src/api/generated
```

## Thanh toán

Hai cổng trực tuyến: **VNPAY** (sandbox) và **VietQR** (chuyển khoản, đối soát qua webhook SePay).
Thanh toán khi nhận hàng (COD) nằm trong luồng đặt hàng, không qua cổng.
