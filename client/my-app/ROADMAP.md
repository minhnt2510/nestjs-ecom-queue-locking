# Roadmap Frontend — Khoa Luận Tốt Nghiệp

> Tài liệu này map các module giao diện (FE) với các API đã có ở Backend, giúp theo dõi trạng thái tích hợp và các tính năng còn thiếu.

---

## 1. Auth & User Profile (Đã tích hợp Backend Chương 6, 10)

| Module | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| **Đăng ký** | Giao diện đăng ký (`RegisterPage`) | 🔄 Đang hoàn thiện | Tích hợp API `/auth/register` + OTP |
| **Đăng nhập** | Đăng nhập bằng Email/Password (`LoginPage`) | 🔄 Đang hoàn thiện | Xử lý lưu Access/Refresh Token |
| **OAuth** | Đăng nhập Google (`AuthCallbackPage`) | 🔄 Đang hoàn thiện | Xử lý redirect và token |
| **Bảo mật** | 2FA (TOTP) | ⬜ Chưa làm | Cần UI quét mã QR, nhập OTP |
| **Hồ sơ** | Xem/Sửa thông tin cá nhân (`ProfilePage`) | 🔄 Đang hoàn thiện | Tích hợp `/profile` |

---

## 2. E-commerce Core (Đồng bộ Backend Chương 13, 14)

| Module | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| **Trang chủ** | Banner, Danh mục, Sản phẩm nổi bật (`HomePage`) | ✅ Hoàn thành | Lắp ghép 8 component (QuickActions, BannerAds, PromoSection, Categories, FlashSale, TopSearches, BrandGrid, SuggestionTabs) + ProductCard; dùng đúng Design System token |
| **Sản phẩm** | Danh sách + Lọc/Sort (`ProductsPage`) | ✅ Hoàn thành | Gọi API `/products` với query (minPrice, keyword...); tách `ProductFilter` thành component riêng |
| **Chi tiết SP** | Hiển thị SKU, Variants, Hình ảnh (`ProductDetailPage`) | 🔄 Đang hoàn thiện | Xử lý logic chọn Options sinh ra SKU |
| **Giỏ hàng** | Thêm/Xóa/Sửa số lượng (`CartPage`) | 🔄 Đang hoàn thiện | Validate số lượng tồn kho (stock) |
| **Đơn hàng** | Danh sách đơn (`OrdersPage`) + Chi tiết (`OrderDetailPage`) | 🔄 Đang hoàn thiện | Xử lý trạng thái đơn hàng |
| **Wishlist** | Thêm sản phẩm yêu thích (`WishlistPage`) | ✅ Hoàn thành | Empty state + skeleton loading nâng cấp |
| **Đánh giá** | Lịch sử đánh giá (`MyReviewsPage`) | 🔄 Đang hoàn thiện | |

---

## 3. Trang Quản trị (Admin / Seller)

| Module | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| **Dashboard** | Thống kê tổng quan (`AdminDashboardPage`) | 🔄 Đang hoàn thiện | |
| **Quản lý User**| Khóa/Mở, Đổi Role (`UsersPage`) | 🔄 Đang hoàn thiện | Yêu cầu quyền ADMIN |
| **Quản lý SP** | Admin/Seller đăng sản phẩm | ⬜ Chưa làm | Tích hợp module Media upload (AWS S3) |
| **Phân quyền** | Giao diện quản lý Permission | ⬜ Chưa làm | Map với Role (Chương 9 BE) |

---

## 4. Đã hoàn thành (UI)

- [x] Đồng bộ toàn bộ màu Shopee (`#ee4d2d`, `bg-orange-50`, `#f5f5f5`) sang Design System token (`accent`, `gold`, `body-bg`) — 9 file trang chủ + ProductCard.
- [x] Tách `ProductFilter` khỏi `ProductsPage` (giảm tải file, logic giữ nguyên).
- [x] Tạo `AppFooter` (thương hiệu, cột link hỗ trợ, social icon) thay Footer inline trong `AppShell`.
- [x] Nâng cấp empty state `WishlistPage` + trang 404 `NotFoundPage`.
- [x] Thêm `HomePromoSection` (4 ô khuyến mãi) dưới `HomeBannerAds`.

## 5. Công việc tiếp theo (Next Steps)

- [ ] Cập nhật toàn bộ các file generated API (Orval) dựa trên OpenAPI mới nhất của BE (`npx orval`).
- [ ] Ráp các endpoint còn thiếu cho phần Products và Giỏ hàng.
- [ ] Tích hợp Upload hình ảnh (Presigned URL của S3) cho trang quản lý sản phẩm.

> *Ghi chú: Đánh dấu ✅ vào cột Trạng thái khi đã hoàn thành tích hợp API thực tế.*
