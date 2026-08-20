# sàn. — Client (React + Vite)

Frontend của nền tảng thương mại điện tử **sàn.** — khóa luận tốt nghiệp.
React 19 + Vite + Tailwind CSS 4 + TanStack Query + React Router 7, thiết kế theo
design system riêng (warm ivory, garnet + gold, serif Cormorant Garamond).

## Công nghệ

- **React 19** + TypeScript, **Vite 8** (HMR)
- **Tailwind CSS 4** + `tokens.css` (design tokens theo `design.md`)
- **TanStack Query** — cache server state, mutation, invalidation
- **React Router 7** — route guard theo role (`RequireRole`)
- **orval** — sinh toàn bộ `src/api/hooks.ts` từ `server/openapi.json`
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
cd ../client/my-app && npm run api:gen   # orval → src/api/hooks.ts
```

## Cấu trúc

```
src/
├── api/          # hooks.ts (orval), http.ts (axios + refresh token), token.ts
├── auth/         # AuthContext (login/register/logout, gộp giỏ khách), RequireAuth, RequireRole
├── components/   # AppShell, ProductCard, ReviewSection, WishlistButton, RevenueBars, ui/*
├── lib/          # format, useCart (giỏ server + guest), useWishlist, guestCart
└── pages/        # Home, Products, ProductDetail, Cart, Orders, Profile, Wishlist, ...
    ├── seller/   # kênh người bán
    └── admin/    # quản trị
```
