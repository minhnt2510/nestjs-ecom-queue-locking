# sàn. — Client (React + Vite)

Frontend của nền tảng thương mại điện tử **sàn.** — khóa luận tốt nghiệp.
React 19 + Vite + Tailwind CSS 4 + TanStack Query + React Router 7, thiết kế theo
design system riêng (warm ivory, garnet + gold, serif Cormorant Garamond).

## Công nghệ

- **React 19** + TypeScript, **Vite 8** (HMR)
- **Tailwind CSS 4** + `tokens.css` (design tokens theo `design.md`)
- **TanStack Query** — cache server state, mutation, invalidation
- **React Router 7** — route guard theo role (`RequireRole`)
- **orval** — sinh `src/api/generated/*` từ `server/openapi.json` (`src/api/hooks.ts` gom lại để import)
- **react-hook-form + zod**, **sonner** (toast), **lucide-react** (icon)

## Chức năng theo đối tượng

| Đối tượng | Trang / tính năng |
|---|---|
| Khách vãng lai | Trang chủ (banner carousel, deal, danh mục, thương hiệu, gợi ý), danh sách sản phẩm (lọc/sort/phân trang), chi tiết sản phẩm (phân loại, ảnh, đánh giá, sản phẩm liên quan), **giỏ hàng tạm localStorage → gộp khi đăng nhập** |
| User | Giỏ hàng + checkout (địa chỉ giao hàng), đơn hàng (hủy, theo dõi trạng thái, thông tin giao), **đánh giá sản phẩm** (sau khi nhận hàng), **wishlist**, "Đánh giá của tôi", Hồ sơ (avatar, giới tính, ngày sinh, **đổi mật khẩu, 2FA**, **đăng ký kênh bán**) |
| Seller | `/seller` — dashboard (thống kê + **biểu đồ doanh thu 14 ngày**, tồn kho thấp), quản lý sản phẩm (thêm/sửa/xóa với phân loại & SKU tự sinh), quản lý đơn hàng (chuyển trạng thái, xem chi tiết + địa chỉ giao) |
| Admin | `/admin` — dashboard thống kê toàn hệ thống + biểu đồ doanh thu + sản phẩm bán chạy, `/admin/catalog` (CRUD thương hiệu & danh mục), trang Users (tìm kiếm, lọc role, khóa/mở khóa, phân vai), quản lý đơn toàn hệ thống |

## Chạy

```bash
npm install
npm run dev          # Vite dev server (mặc định :5173, proxy API tới :3000)
```

## Tái sinh API client sau khi server đổi

```bash
cd ../server && npm run swagger:export   # xuất openapi.json
cd ../client/my-app && npm run api:gen   # orval → src/api/generated + src/api/hooks.ts
```

## Cấu trúc

```
src/
├── main.tsx, index.css
├── app/        # routes.tsx (bảng định tuyến), layout/ (AppShell, footer, menu, chuông thông báo)
├── api/        # http.ts (axios + refresh token), token.ts, hooks.ts, generated/ (orval — không sửa tay)
├── shared/     # ui/ (Button, Dialog, Field...), components/, lib/ (format, i18n, socket, qr...)
└── features/   # mỗi tính năng một thư mục, bên trong chia pages/ components/ lib/ api/
    ├── auth, account, home, catalog, reviews, checkout, orders, returns
    ├── feed, events, storefront, chat, notifications, assistant, info
    ├── seller/     # kênh người bán
    └── admin/      # quản trị
```

Quy ước: file trang nằm trong `pages/`, thành phần giao diện trong `components/`, hook và hàm trong `lib/`.
