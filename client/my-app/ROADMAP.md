# Roadmap Frontend — Khoa Luận Tốt Nghiệp

> Tài liệu này map các module giao diện (FE) với các API đã có ở Backend, giúp theo dõi trạng thái tích hợp, bug và các tính năng còn thiếu.

---

## 1. Auth & User Profile (Đã tích hợp Backend Chương 6, 10)

| Module | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| **Đăng ký** | Giao diện đăng ký (`RegisterPage`) | ✅ Hoàn thành | Tích hợp `/auth/register` + OTP + Link đăng ký bán hàng |
| **Đăng ký Seller** | Giao diện đăng ký Seller (`RegisterSellerPage`) | ✅ Hoàn thành | Tích hợp `/auth/register-seller` (7 trường xác minh) |
| **Đăng nhập** | Đăng nhập bằng Email/Password (`LoginPage`) | ⚠️ Cần bổ sung | Thiếu form nhập TOTP khi user bật 2FA (`totpRequired`) |
| **OAuth** | Đăng nhập Google (`AuthCallbackPage`) | ✅ Hoàn thành | Xử lý redirect và token |
| **Bảo mật 2FA** | Bật / Tắt 2FA (`ProfilePage`) | ✅ Hoàn thành | Quét mã QR, secret, kích hoạt & tắt với mã 6 số |
| **Hồ sơ** | Xem/Sửa thông tin cá nhân (`ProfilePage`) | ✅ Hoàn thành | Tích hợp `/profile`, upload avatar qua S3/media, đổi password, nâng cấp seller |

---

## 2. E-commerce Core (Đồng bộ Backend Chương 13, 14)

| Module | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| **Trang chủ** | Banner, Danh mục, Sản phẩm nổi bật (`HomePage`) | ✅ Hoàn thành | Lắp ghép 8 component + ProductCard; chuẩn token Design System |
| **Sản phẩm** | Danh sách + Lọc/Sort (`ProductsPage`) | ✅ Hoàn thành | Gọi API `/products` với query; `ProductFilter` tách component riêng |
| **Chi tiết SP** | Hiển thị SKU, Variants, Hình ảnh (`ProductDetailPage`) | ⚠️ Bug nhỏ | ✅ Logic chọn Variant sinh SKU, tồn kho, thêm giỏ/mua ngay.<br>🔴 **Bug:** `ProductImage` chưa truyền prop `src` nên chỉ hiện placeholder xám. |
| **Giỏ hàng** | Thêm/Xóa/Sửa số lượng (`CartPage`) | ⚠️ Bug nhỏ | ✅ Gom nhóm theo shop, tính khuyến mãi/voucher, form giao hàng.<br>🔴 **Bug:** `ProductImage` chưa nhận `src`. |
| **Đơn mua** | Danh sách đơn (`OrdersPage`) | ✅ Hoàn thành | Lọc theo tab trạng thái, hủy đơn hàng trong dialog |
| **Chi tiết Đơn** | Chi tiết đơn + Timeline (`OrderDetailPage`) | ⚠️ Bug nhỏ | ✅ Timeline trạng thái đơn, danh sách snapshot, shipping info, hủy đơn.<br>🔴 **Bug:** `ProductImage` chưa nhận `src`. |
| **Wishlist** | Thêm sản phẩm yêu thích (`WishlistPage`) | ✅ Hoàn thành | Tích hợp `/wishlist` (add/remove), empty state + skeleton loading |
| **Đánh giá** | Danh sách đánh giá của tôi (`MyReviewsPage`) | ⚠️ Thiếu UI | ✅ Xem và xóa đánh giá cá nhân.<br>🟡 **Thiếu:** Flow bấm "Viết đánh giá" từ đơn hàng đã giao (`DELIVERED`). |
| **Chat & CSKH** | Nhắn tin Buyer <-> Seller (`ChatPage`) | ✅ Hoàn thành | Tích hợp Socket.io, danh sách hội thoại, gửi tin nhắn, đính kèm sản phẩm |

---

## 3. Trang Quản trị (Admin & Seller Centre)

| Module | Chức năng | Trạng thái | Ghi chú |
|---|---|---|---|
| **Admin Dashboard** | Thống kê tổng quan (`AdminDashboardPage`) | ✅ Hoàn thành | Thống kê số lượng user/sp/đơn, biểu đồ doanh thu, top sản phẩm |
| **Admin Users** | Quản lý User (`UsersPage`) | ✅ Hoàn thành | Danh sách, khóa/mở tài khoản, đổi vai trò |
| **Admin Catalog** | Danh mục & Thương hiệu (`AdminCatalogPage`) | ✅ Hoàn thành | CRUD Thương hiệu & Danh mục sản phẩm |
| **Admin Rút tiền** | Duyệt lệnh rút tiền (`AdminWithdrawalsPage`) | ✅ Hoàn thành | Xem danh sách yêu cầu rút tiền, duyệt `APPROVED` hoặc từ chối `REJECTED` |
| **Seller Dashboard**| Tổng quan người bán (`SellerHomePage`) | ✅ Hoàn thành | Chỉ số doanh thu, đơn hàng, sản phẩm của shop |
| **Seller Sản phẩm**| Quản lý sản phẩm (`SellerProductsPage`, `ProductFormPage`) | ✅ Hoàn thành | Danh sách, lọc, form thêm/sửa sản phẩm kèm biến thể & SKU |
| **Seller Đơn hàng**| Quản lý đơn hàng (`SellerOrdersPage`) | ✅ Hoàn thành | Xem đơn shop, cập nhật trạng thái đơn (chờ lấy -> đang giao -> đã giao/trả) |
| **Seller Marketing**| Khuyến mãi & Voucher (`SellerMarketingPage`) | ✅ Hoàn thành | Tạo Voucher, Discount, Flash Sale theo shop |
| **Seller Tài chính**| Ví & Rút tiền (`SellerFinancePage`) | ✅ Hoàn thành | Xem số dư ví, lịch sử cộng trừ doanh thu (phí sàn 5%), tạo lệnh rút tiền |
| **Seller Phân tích**| Dữ liệu hiệu suất (`SellerAnalyticsPage`) | ✅ Hoàn thành | Báo cáo lượt xem (`ProductView`), chuyển đổi, top sản phẩm |
| **Seller Đánh giá**| Phản hồi khách hàng (`SellerReviewsPage`) | ✅ Hoàn thành | Xem đánh giá sản phẩm shop và gửi phản hồi trả lời |
| **Seller Cài đặt Shop**| Cài đặt thông tin shop (T5) | ⬜ Chưa làm | Logo, banner gian hàng, vacation mode |

---

## 4. Danh sách Bug & Thiếu sót cần xử lý (Action Items)

| Ưu tiên | Hạng mục | Chi tiết |
|---|---|---|
| 🔴 **Critical** | `ProductImage.tsx` | Component hiện tại chỉ render ô vuông placeholder `bg-paper-emit`, chưa render thẻ `<img>` khi có `src`. Cần bổ sung prop `src` và fallback. |
| 🔴 **Critical** | `LoginPage.tsx` | Khi user bật 2FA, BE báo lỗi `totpRequired` nhưng FE chưa có input để nhập mã 6 số gửi kèm. |
| 🟠 **Medium** | `ProfilePage.tsx` | Nút "Thay đổi" cạnh email và số điện thoại đang thiếu handler `onClick`; các link sidebar `#` chưa có trang nên ẩn/disable. |
| 🟡 **Low** | `OrderDetailPage.tsx` | Khi đơn hàng ở trạng thái `DELIVERED`, cần thêm nút "Đánh giá sản phẩm" để dẫn tới form viết review. |
| 🟡 **Low** | Seller Profile | `ProfilePage` chưa có field cho phép SELLER chỉnh sửa `shopName`. |
