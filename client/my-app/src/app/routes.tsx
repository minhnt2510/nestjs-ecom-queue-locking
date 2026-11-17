import { createBrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../features/auth/lib/AuthContext';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { RequireRole } from '../features/auth/components/RequireRole';
import { AppShell } from './layout/AppShell';
import { AuthCallbackPage } from '../features/auth/pages/AuthCallbackPage';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage';
import { RegisterPage } from '../features/auth/pages/RegisterPage';
import { RegisterSellerPage } from '../features/auth/pages/RegisterSellerPage';
import { ProfilePage } from '../features/account/pages/ProfilePage';
import { NotificationsPage } from '../features/notifications/pages/NotificationsPage';
import { AddressesPage } from '../features/account/pages/AddressesPage';
import { UsersPage } from '../features/admin/pages/UsersPage';
import { CartPage } from '../features/checkout/pages/CartPage';
import { VnpayPaymentPage } from '../features/checkout/pages/VietQrPaymentPage';
import { CheckoutResultPage } from '../features/checkout/pages/CheckoutResultPage';
import { SellerInventoryPage } from '../features/seller/pages/SellerInventoryPage';
import { AdminJobsPage } from '../features/admin/pages/AdminJobsPage';
import { VnpayReturnPage } from '../features/checkout/pages/VnpayReturnPage';
import { OrdersPage } from '../features/orders/pages/OrdersPage';
import { OrderDetailPage } from '../features/orders/pages/OrderDetailPage';
import { ReturnRedirectPage } from '../features/orders/pages/ReturnRedirectPage';
import { ProductsPage } from '../features/catalog/pages/ProductsPage';
import { ProductDetailPage } from '../features/catalog/pages/ProductDetailPage';
import { HomePage } from '../features/home/pages/HomePage';
import { WishlistPage } from '../features/catalog/pages/WishlistPage';
import { MyReviewsPage } from '../features/reviews/pages/MyReviewsPage';
import { ChatPage } from '../features/chat/pages/ChatPage';
import { NotFoundPage } from '../features/info/pages/NotFoundPage';
import { SellerLayout } from '../features/seller/pages/SellerLayout';
import { SellerHomePage } from '../features/seller/pages/SellerHomePage';
import { SellerProductsPage } from '../features/seller/pages/SellerProductsPage';
import { SellerOrdersPage } from '../features/seller/pages/SellerOrdersPage';
import { SellerCatalogPage } from '../features/seller/pages/SellerCatalogPage';
import { SellerCampaignsPage } from '../features/seller/pages/SellerCampaignsPage';
import { SellerCustomersPage } from '../features/seller/pages/SellerCustomersPage';
import { SellerPerformancePage } from '../features/seller/pages/SellerPerformancePage';
import { SellerReturnsPage } from '../features/seller/pages/SellerReturnsPage';
import { SellerOrderDetailPage } from '../features/seller/pages/SellerOrderDetailPage';
import { SellerMarketingPage } from '../features/seller/pages/SellerMarketingPage';
import { SellerReviewsPage } from '../features/seller/pages/SellerReviewsPage';
import { SellerFinancePage } from '../features/seller/pages/SellerFinancePage';
import { SellerAnalyticsPage } from '../features/seller/pages/SellerAnalyticsPage';
import { ProductFormPage } from '../features/seller/pages/ProductFormPage';
import { AdminDashboardPage } from '../features/admin/pages/AdminDashboardPage';
import { AdminRiskPage } from '../features/admin/pages/AdminRiskPage';
import { AdminOrdersPage } from '../features/admin/pages/AdminOrdersPage';
import { AdminCatalogPage } from '../features/admin/pages/AdminCatalogPage';
import { AdminWithdrawalsPage } from '../features/admin/pages/AdminWithdrawalsPage';
import { AdminPaymentsPage } from '../features/admin/pages/AdminPaymentsPage';
import { AdminReconciliationPage } from '../features/admin/pages/AdminReconciliationPage';
import { AdminModerationPage } from '../features/admin/pages/AdminModerationPage';
import { AdminCampaignsPage } from '../features/admin/pages/AdminCampaignsPage';
import { AdminShopsPage } from '../features/admin/pages/AdminShopsPage';
import { AdminRolesPage } from '../features/admin/pages/AdminRolesPage';
import { AdminNotificationsPage } from '../features/admin/pages/AdminNotificationsPage';
import { AdminLayout } from '../features/admin/pages/AdminLayout';
import { SellerShopSettingsPage } from '../features/seller/pages/SellerShopSettingsPage';
import { SellerAiPage } from '../features/seller/pages/SellerAiPage';
import { ShopsPage } from '../features/storefront/pages/ShopsPage';
import { ShopFrontPage } from '../features/storefront/pages/ShopFrontPage';
import { FeedPage } from '../features/feed/pages/FeedPage';
import { OrderVerifyPage } from '../features/orders/pages/OrderVerifyPage';
import { PolicyPage } from '../features/info/pages/PolicyPage';
import { AdminReturnsPage } from '../features/admin/pages/AdminReturnsPage';
import { AdminReturnDetailPage } from '../features/admin/pages/AdminReturnDetailPage';
import { ExploreSellerPage } from '../features/feed/pages/ExploreSellerPage';
import { SellerPostsPage } from '../features/seller/pages/SellerPostsPage';
import { VoucherPage } from '../features/events/pages/VoucherPage';
import { CouponPage } from '../features/events/pages/CouponPage';
import { FreeshipPage } from '../features/events/pages/FreeshipPage';
import { OutletPage } from '../features/events/pages/OutletPage';
import { Deal1KPage } from '../features/events/pages/Deal1KPage';
import { FlashSalePage } from '../features/events/pages/FlashSalePage';
import { ZeroFeePage } from '../features/events/pages/ZeroFeePage';
import { BogoPage } from '../features/events/pages/BogoPage';

/** Bảng định tuyến của toàn bộ ứng dụng. */
export const router = createBrowserRouter([
  {
    element: <AuthProvider />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/register-seller', element: <RegisterSellerPage /> },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      {
        element: <AppShell />,
        children: [
          // public browsing — catalog endpoints are public on the BE
          { index: true, element: <HomePage /> },
          { path: 'products', element: <ProductsPage /> },
          { path: 'products/:id', element: <ProductDetailPage /> },
          { path: 'shops', element: <ShopsPage /> },
          { path: 'shop/:id', element: <ShopFrontPage /> },
          { path: 'feed', element: <FeedPage /> },
          { path: 'verify/order/:id', element: <OrderVerifyPage /> },
          { path: 'chinh-sach/:slug', element: <PolicyPage /> },
          { path: 'explore', element: <ExploreSellerPage /> },
          { path: 'events/voucher', element: <VoucherPage /> },
          { path: 'events/coupon', element: <CouponPage /> },
          { path: 'events/freeship', element: <FreeshipPage /> },
          { path: 'events/outlet', element: <OutletPage /> },
          { path: 'events/deal-1k', element: <Deal1KPage /> },
          { path: 'events/flash-sale', element: <FlashSalePage /> },
          { path: 'events/zero-fee', element: <ZeroFeePage /> },
          { path: 'events/bogo', element: <BogoPage /> },
          {
            // authenticated areas — cart, orders, profile, admin
            element: <RequireAuth />,
            children: [
              { path: 'cart', element: <CartPage /> },
              { path: 'wishlist', element: <WishlistPage /> },
              { path: 'payments/:id', element: <VnpayPaymentPage /> },
              { path: 'checkout/success', element: <CheckoutResultPage /> },
              { path: 'payments/vnpay/return', element: <VnpayReturnPage /> },
              { path: 'orders', element: <OrdersPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'addresses', element: <AddressesPage /> },
              { path: 'orders/:id', element: <OrderDetailPage /> },
              { path: 'returns/:id', element: <ReturnRedirectPage /> },
              { path: 'chat', element: <ChatPage /> },
              { path: 'reviews/mine', element: <MyReviewsPage /> },
              { path: 'profile', element: <ProfilePage /> },
              {
                // admin — chỉ vai trò ADMIN từ backend
                element: <RequireRole roles={['ADMIN']} />,
                children: [
                  {
                    path: 'admin',
                    element: <AdminLayout />,
                    children: [
                      { index: true, element: <AdminDashboardPage /> },
                      { path: 'orders', element: <AdminOrdersPage /> },
                      { path: 'risk', element: <AdminRiskPage /> },
                      { path: 'catalog', element: <AdminCatalogPage /> },
                      { path: 'withdrawals', element: <AdminWithdrawalsPage /> },
                      { path: 'payments', element: <AdminPaymentsPage /> },
                      { path: 'reconciliation', element: <AdminReconciliationPage /> },
                      { path: 'moderation', element: <AdminModerationPage /> },
                      { path: 'campaigns', element: <AdminCampaignsPage /> },
                      { path: 'shops', element: <AdminShopsPage /> },
                      { path: 'returns', element: <AdminReturnsPage /> },
                      { path: 'returns/:id', element: <AdminReturnDetailPage /> },
                      { path: 'users', element: <UsersPage /> },
                      { path: 'roles', element: <AdminRolesPage /> },
                      { path: 'notifications', element: <AdminNotificationsPage /> },
                      { path: 'jobs', element: <AdminJobsPage /> },
                    ],
                  },
                  { path: 'users', element: <UsersPage /> },
                ],
              },
            ],
          },
          // 404 — mọi đường dẫn không khớp
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            // kênh người bán — SELLER và ADMIN từ backend
            element: <RequireRole roles={['ADMIN', 'SELLER']} />,
            children: [
              {
                path: 'seller',
                element: <SellerLayout />,
                children: [
                  { index: true, element: <SellerHomePage /> },
                  { path: 'products', element: <SellerProductsPage /> },
                  { path: 'products/new', element: <ProductFormPage /> },
                  { path: 'products/:id/edit', element: <ProductFormPage /> },
                  { path: 'inventory', element: <SellerInventoryPage /> },
                  { path: 'catalog', element: <SellerCatalogPage /> },
                  { path: 'campaigns', element: <SellerCampaignsPage /> },
                  { path: 'customers', element: <SellerCustomersPage /> },
                  { path: 'performance', element: <SellerPerformancePage /> },
                  { path: 'returns', element: <SellerReturnsPage /> },
                  { path: 'posts', element: <SellerPostsPage /> },
                  { path: 'orders', element: <SellerOrdersPage /> },
                  { path: 'orders/:id', element: <SellerOrderDetailPage /> },
                  { path: 'promotions', element: <SellerMarketingPage /> },
                  { path: 'finance', element: <SellerFinancePage /> },
                  { path: 'analytics', element: <SellerAnalyticsPage /> },
                  { path: 'reviews', element: <SellerReviewsPage /> },
                  { path: 'chat', element: <ChatPage /> },
                  { path: 'ai', element: <SellerAiPage /> },
                  { path: 'settings', element: <SellerShopSettingsPage /> },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);
