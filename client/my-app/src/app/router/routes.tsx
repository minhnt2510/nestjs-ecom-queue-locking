import { createBrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/context/AuthContext';
import { RequireAuth } from '@/features/auth/guards/RequireAuth';
import { RequireRole } from '@/features/auth/guards/RequireRole';
import { AppShell } from '@/app/layouts/AppShell';
import { AuthCallbackPage } from '@/features/auth/pages/AuthCallbackPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { LandingPage } from '@/features/landing/pages/LandingPage';
import { WelcomeGate } from '@/features/landing/guards/WelcomeGate';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { RegisterSellerPage } from '@/features/auth/pages/RegisterSellerPage';
import { ProfilePage } from '@/features/account/pages/ProfilePage';
import { NotificationsPage } from '@/features/notifications/pages/NotificationsPage';
import { AddressesPage } from '@/features/account/pages/AddressesPage';
import { UsersPage } from '@/features/admin/pages/users/UsersPage';
import { CartPage } from '@/features/checkout/pages/CartPage';
import { VnpayPaymentPage } from '@/features/checkout/pages/payment/VietQrPaymentPage';
import { CheckoutResultPage } from '@/features/checkout/pages/payment/CheckoutResultPage';
import { SellerInventoryPage } from '@/features/seller/pages/products/SellerInventoryPage';
import { AdminJobsPage } from '@/features/admin/pages/system/AdminJobsPage';
import { VnpayReturnPage } from '@/features/checkout/pages/payment/VnpayReturnPage';
import { OrdersPage } from '@/features/orders/pages/OrdersPage';
import { OrderDetailPage } from '@/features/orders/pages/OrderDetailPage';
import { ReturnRedirectPage } from '@/features/orders/pages/ReturnRedirectPage';
import { ProductsPage } from '@/features/catalog/pages/ProductsPage';
import { ProductDetailPage } from '@/features/catalog/pages/ProductDetailPage';
import { HomePage } from '@/features/home/pages/HomePage';
import { WishlistPage } from '@/features/catalog/pages/WishlistPage';
import { MyReviewsPage } from '@/features/reviews/pages/MyReviewsPage';
import { ChatPage } from '@/features/chat/pages/ChatPage';
import { NotFoundPage } from '@/features/info/pages/NotFoundPage';
import { SellerLayout } from '@/features/seller/layouts/SellerLayout';
import { SellerHomePage } from '@/features/seller/pages/dashboard/SellerHomePage';
import { SellerProductsPage } from '@/features/seller/pages/products/SellerProductsPage';
import { SellerOrdersPage } from '@/features/seller/pages/orders/SellerOrdersPage';
import { SellerCatalogPage } from '@/features/seller/pages/products/SellerCatalogPage';
import { SellerCampaignsPage } from '@/features/seller/pages/marketing/SellerCampaignsPage';
import { SellerCustomersPage } from '@/features/seller/pages/customers/SellerCustomersPage';
import { SellerPerformancePage } from '@/features/seller/pages/dashboard/SellerPerformancePage';
import { SellerReturnsPage } from '@/features/seller/pages/orders/SellerReturnsPage';
import { SellerOrderDetailPage } from '@/features/seller/pages/orders/SellerOrderDetailPage';
import { SellerMarketingPage } from '@/features/seller/pages/marketing/SellerMarketingPage';
import { SellerReviewsPage } from '@/features/seller/pages/customers/SellerReviewsPage';
import { SellerFinancePage } from '@/features/seller/pages/finance/SellerFinancePage';
import { SellerAnalyticsPage } from '@/features/seller/pages/dashboard/SellerAnalyticsPage';
import { ProductFormPage } from '@/features/seller/pages/products/ProductFormPage';
import { AdminDashboardPage } from '@/features/admin/pages/dashboard/AdminDashboardPage';
import { AdminOrdersPage } from '@/features/admin/pages/orders/AdminOrdersPage';
import { AdminCatalogPage } from '@/features/admin/pages/catalog/AdminCatalogPage';
import { AdminWithdrawalsPage } from '@/features/admin/pages/finance/AdminWithdrawalsPage';
import { AdminPaymentsPage } from '@/features/admin/pages/finance/AdminPaymentsPage';
import { AdminReconciliationPage } from '@/features/admin/pages/finance/AdminReconciliationPage';
import { AdminModerationPage } from '@/features/admin/pages/moderation/AdminModerationPage';
import { AdminCampaignsPage } from '@/features/admin/pages/campaigns/AdminCampaignsPage';
import { AdminShopsPage } from '@/features/admin/pages/shops/AdminShopsPage';
import { AdminNotificationsPage } from '@/features/admin/pages/system/AdminNotificationsPage';
import { AdminLayout } from '@/features/admin/layouts/AdminLayout';
import { SellerShopSettingsPage } from '@/features/seller/pages/settings/SellerShopSettingsPage';
import { SellerAiPage } from '@/features/seller/pages/ai/SellerAiPage';
import { ShopsPage } from '@/features/storefront/pages/ShopsPage';
import { ShopFrontPage } from '@/features/storefront/pages/ShopFrontPage';
import { FeedPage } from '@/features/feed/pages/FeedPage';
import { OrderVerifyPage } from '@/features/orders/pages/OrderVerifyPage';
import { PolicyPage } from '@/features/info/pages/PolicyPage';
import { AdminReturnsPage } from '@/features/admin/pages/returns/AdminReturnsPage';
import { AdminReturnDetailPage } from '@/features/admin/pages/returns/AdminReturnDetailPage';
import { ExploreSellerPage } from '@/features/feed/pages/ExploreSellerPage';
import { SellerPostsPage } from '@/features/seller/pages/marketing/SellerPostsPage';
import { VoucherPage } from '@/features/events/pages/VoucherPage';
import { CouponPage } from '@/features/events/pages/CouponPage';
import { FreeshipPage } from '@/features/events/pages/FreeshipPage';
import { OutletPage } from '@/features/events/pages/OutletPage';
import { Deal1KPage } from '@/features/events/pages/Deal1KPage';
import { FlashSalePage } from '@/features/events/pages/FlashSalePage';
import { ZeroFeePage } from '@/features/events/pages/ZeroFeePage';
import { BogoPage } from '@/features/events/pages/BogoPage';

/** Bảng định tuyến của toàn bộ ứng dụng. */
export const router = createBrowserRouter([
  {
    element: <AuthProvider />,
    children: [
      { path: '/welcome', element: <LandingPage /> },
      { path: '/login', element: <LoginPage portal="buyer" /> },
      { path: '/seller/login', element: <LoginPage portal="seller" /> },
      { path: '/admin/login', element: <LoginPage portal="admin" /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/register-seller', element: <RegisterSellerPage /> },
      { path: '/auth/callback', element: <AuthCallbackPage /> },
      {
        element: <AppShell />,
        children: [
          // public browsing — catalog endpoints are public on the BE
          { index: true, element: <WelcomeGate><HomePage /></WelcomeGate> },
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
