# sàn. — Client (React + Vite)

Frontend của nền tảng thương mại điện tử **sàn.** — khóa luận tốt nghiệp.
React 19 + Vite + Tailwind CSS 4 + TanStack Query + React Router 7, thiết kế theo
design system riêng (warm ivory, garnet + gold, serif Cormorant Garamond).

## Công nghệ

- **React 19** + TypeScript, **Vite 8** (HMR)
- **Tailwind CSS 4** + `src/styles/tokens.css` (design tokens theo `design.md`)
- **i18next + react-i18next** — đa ngôn ngữ giao diện (vi/en), chuỗi dịch ở `src/locales/*.json`
- **TanStack Query** — cache server state, mutation, invalidation
- **React Router 7** — route guard theo role (`RequireRole`)
- **orval** — sinh `src/api/generated/*` từ `server/openapi.json` (`src/api/hooks.ts` gom lại để import)
- **react-hook-form + zod**, **sonner** (toast), **lucide-react** (icon)

## Chức năng theo đối tượng

| Đối tượng | Trang / tính năng |
|---|---|
| Khách vãng lai | Trang chủ (banner carousel, deal, danh mục, thương hiệu, gợi ý), danh sách sản phẩm (lọc/sort/phân trang), chi tiết sản phẩm (phân loại, ảnh, đánh giá, sản phẩm liên quan), **giỏ hàng tạm localStorage → gộp khi đăng nhập** |
| User | Giỏ hàng + checkout (địa chỉ giao hàng), đơn hàng (hủy, theo dõi trạng thái, thông tin giao), **đánh giá sản phẩm** (sau khi nhận hàng), **wishlist**, "Đánh giá của tôi", Hồ sơ (avatar, số điện thoại, **đổi mật khẩu**, **đăng ký kênh bán**) |
| Seller | `/seller` — dashboard (thống kê + **biểu đồ doanh thu 14 ngày**, tồn kho thấp), quản lý sản phẩm (thêm/sửa/xóa với phân loại & SKU tự sinh), quản lý đơn hàng (chuyển trạng thái, xem chi tiết + địa chỉ giao) |
| Admin | `/admin` — dashboard thống kê toàn hệ thống + biểu đồ doanh thu + sản phẩm bán chạy, `/admin/catalog` (CRUD thương hiệu & danh mục), trang Users (tìm kiếm, lọc role, khóa/mở khóa), quản lý đơn toàn hệ thống |

## Cổng đăng nhập

| Đường dẫn | Dành cho | Sau khi đăng nhập |
|---|---|---|
| `/welcome` | Trang giới thiệu + chọn cổng (khách lần đầu vào `/` được đưa tới đây) | — |
| `/login` | Người mua (mọi tài khoản) | `/` |
| `/seller/login` | Người bán (SELLER, ADMIN) | `/seller` |
| `/admin/login` | Quản trị (ADMIN) | `/admin` |

Sai vai so với cổng → báo lỗi và không giữ phiên. Cấu hình ở `features/auth/constants/portals.ts`.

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

Import trong `src` dùng alias `@/` (vd `import { Button } from '@/components/ui/Button'`).

```
src/
├── main.tsx            # điểm vào: nạp style, i18n, provider, router
├── app/
│   ├── router/         # routes.tsx — bảng định tuyến
│   ├── providers/      # AppProviders (React Query, toast)
│   └── layouts/        # AppShell + components/ (footer, menu, chuông thông báo)
├── api/                # http.ts (axios + refresh token), token.ts, hooks.ts, generated/ (orval — không sửa tay)
├── components/
│   ├── ui/             # Button, Dialog, Dropdown, Field, SelectField, LoadingSpinner
│   └── common/         # Pagination, ProductImage
├── lib/                # thư viện cấu hình sẵn: i18n, queryClient, socket, googleMaps
├── locales/            # vi.json, en.json
├── utils/              # format, qr, barcode, media
├── constants/          # vnProvinces
├── styles/             # index.css, tokens.css
└── features/<tính năng>/
    ├── pages/          # màn hình gắn với route (chia thư mục con theo nhóm nếu nhiều)
    ├── components/     # thành phần giao diện riêng của tính năng
    ├── layouts/        # layout riêng (seller, admin)
    ├── hooks/          # custom hook (useCart, useWishlist, useChatInbox...)
    ├── api/            # gọi API viết tay ngoài orval
    ├── context/, guards/   # (auth) AuthContext, RequireAuth, RequireRole
    ├── types/, constants/, utils/, data/
```

Tính năng: `landing, auth, account, home, catalog, reviews, checkout, orders, returns, feed, events,
storefront, chat, notifications, assistant, info, seller, admin`.

Quy ước:
- Code dùng chung ≥ 2 tính năng thì đưa lên `src/components`, `src/utils`, `src/lib`.
- Trang lớn tách phần con sang `components/<nhóm>/` của tính năng.
- Chuỗi giao diện cần dịch thêm vào `src/locales/vi.json` + `en.json`, dùng `useTranslation()` của react-i18next.
