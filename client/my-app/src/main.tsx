import { StrictMode } from 'react';
import { createQueryClient } from './lib/queryClient';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/700.css';
import './index.css';
import './api/http';
import { AuthProvider } from './auth/AuthContext';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRole } from './auth/RequireRole';
import { SellerInsightsPage } from './pages/seller/SellerInsightsPage';
import { I18nProvider } from './lib/i18n';
import { AppShell } from './components/AppShell';
import { AuthCallbackPage } from './pages/auth/AuthCallbackPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { RegisterSellerPage } from './pages/auth/RegisterSellerPage';
import { ProfilePage } from './pages/user/ProfilePage';
import { NotificationsPage } from './pages/NotificationsPage';
import { AddressesPage } from './pages/user/AddressesPage';
import { UsersPage } from './pages/admin/UsersPage';
import { CartPage } from './pages/shop/CartPage';
import { VnpayPaymentPage } from './pages/shop/VietQrPaymentPage';
import { CheckoutResultPage } from './pages/shop/CheckoutResultPage';
import { SellerInventoryPage } from './pages/seller/SellerInventoryPage';
import { SellerAuditLogPage } from './pages/seller/SellerAuditLogPage';
import { AdminJobsPage } from './pages/admin/AdminJobsPage';
import { VnpayReturnPage } from './pages/shop/VnpayReturnPage';
import { OrdersPage } from './pages/user/OrdersPage';
import { OrderDetailPage } from './pages/user/OrderDetailPage';
import { ReturnRedirectPage } from './pages/user/ReturnRedirectPage';
import { ProductsPage } from './pages/shop/ProductsPage';
import { ProductDetailPage } from './pages/shop/ProductDetailPage';
import { HomePage } from './pages/shop/HomePage';
import { WishlistPage } from './pages/user/WishlistPage';
import { MyReviewsPage } from './pages/user/MyReviewsPage';
import { ChatPage } from './pages/user/ChatPage';
import { NotFoundPage } from './pages/misc/NotFoundPage';
import { SellerLayout } from './pages/seller/SellerLayout';
import { SellerHomePage } from './pages/seller/SellerHomePage';
import { SellerProductsPage } from './pages/seller/SellerProductsPage';
import { SellerOrdersPage } from './pages/seller/SellerOrdersPage';
import { SellerCatalogPage } from './pages/seller/SellerCatalogPage';
import { SellerCampaignsPage } from './pages/seller/SellerCampaignsPage';
import { SellerCustomersPage } from './pages/seller/SellerCustomersPage';
import { SellerPerformancePage } from './pages/seller/SellerPerformancePage';
import { SellerReturnsPage } from './pages/seller/SellerReturnsPage';
import { SellerOrderDetailPage } from './pages/seller/SellerOrderDetailPage';
import { SellerMarketingPage } from './pages/seller/SellerMarketingPage';
import { SellerReviewsPage } from './pages/seller/SellerReviewsPage';
import { SellerFinancePage } from './pages/seller/SellerFinancePage';
import { SellerAnalyticsPage } from './pages/seller/SellerAnalyticsPage';
import { ProductFormPage } from './pages/seller/ProductFormPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { AdminRiskPage } from './pages/admin/AdminRiskPage';
import { AdminOrdersPage } from './pages/admin/AdminOrdersPage';
import { AdminCatalogPage } from './pages/admin/AdminCatalogPage';
import { AdminWithdrawalsPage } from './pages/admin/AdminWithdrawalsPage';
import { AdminPaymentsPage } from './pages/admin/AdminPaymentsPage';
import { AdminModerationPage } from './pages/admin/AdminModerationPage';
import { AdminCampaignsPage } from './pages/admin/AdminCampaignsPage';
import { AdminShopsPage } from './pages/admin/AdminShopsPage';
import { AdminRolesPage } from './pages/admin/AdminRolesPage';
import { AdminNotificationsPage } from './pages/admin/AdminNotificationsPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { SellerShopSettingsPage } from './pages/seller/SellerShopSettingsPage';
import { SellerAiPage } from './pages/seller/SellerAiPage';
import { SellerStudioPage } from './pages/seller/SellerStudioPage';

import { ShopsPage } from './pages/shop/ShopsPage';
import { ShopFrontPage } from './pages/shop/ShopFrontPage';
import { FeedPage } from './pages/feed/FeedPage';
import { OrderVerifyPage } from './pages/shop/OrderVerifyPage';
import { CuratorHubPage } from './pages/curator/CuratorHubPage';
import { CuratorsPage } from './pages/curator/CuratorsPage';
import { CuratorShowcasePage } from './pages/curator/CuratorShowcasePage';
import { AdminCuratorsPage } from './pages/admin/AdminCuratorsPage';
import { AdminReturnsPage } from './pages/admin/AdminReturnsPage';
import { AdminReturnDetailPage } from './pages/admin/AdminReturnDetailPage';
import { SellerAutomationPage } from './pages/seller/SellerAutomationPage';
import { ExploreSellerPage } from './pages/feed/ExploreSellerPage';
import { SellerPostsPage } from './pages/seller/SellerPostsPage';

import { VoucherPage } from './pages/events/VoucherPage';
import { CouponPage } from './pages/events/CouponPage';
import { FreeshipPage } from './pages/events/FreeshipPage';
import { OutletPage } from './pages/events/OutletPage';
import { TopupPage } from './pages/events/TopupPage';
import { Deal1KPage } from './pages/events/Deal1KPage';
import { ShopVideoPage } from './pages/events/ShopVideoPage';
import { ShopLivePage } from './pages/events/ShopLivePage';
import { InternationalPage } from './pages/events/InternationalPage';
import { LoyaltyPage } from './pages/events/LoyaltyPage';
import { FlashSalePage } from './pages/events/FlashSalePage';
import { ZeroFeePage } from './pages/events/ZeroFeePage';
import { BogoPage } from './pages/events/BogoPage';

const queryClient = createQueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

const router = createBrowserRouter([
  {
    element: <AuthProvider />,
    children: [
      { path: '/login', element: <LoginPage /> },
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
          { path: 'curator', element: <CuratorHubPage /> },
          { path: 'curators', element: <CuratorsPage /> },
          { path: 'curators/:id', element: <CuratorShowcasePage /> },
          { path: 'explore', element: <ExploreSellerPage /> },
          { path: 'events/voucher', element: <VoucherPage /> },
          { path: 'events/coupon', element: <CouponPage /> },
          { path: 'events/freeship', element: <FreeshipPage /> },
          { path: 'events/outlet', element: <OutletPage /> },
          { path: 'events/topup', element: <TopupPage /> },
          { path: 'events/deal-1k', element: <Deal1KPage /> },
          { path: 'events/video', element: <ShopVideoPage /> },
          { path: 'events/live', element: <ShopLivePage /> },
          { path: 'events/international', element: <InternationalPage /> },
          { path: 'events/loyalty', element: <LoyaltyPage /> },
          { path: 'events/flash-sale', element: <FlashSalePage /> },
          { path: 'events/zero-fee', element: <ZeroFeePage /> },
          { path: 'events/bogo', element: <BogoPage /> },
          // giỏ hàng mở cho cả khách vãng lai (lưu localStorage, gộp khi đăng nhập)
              { path: 'cart', element: <CartPage /> },
          {
            // authenticated areas — orders, profile, admin
            element: <RequireAuth />,
            children: [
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
                      { path: 'moderation', element: <AdminModerationPage /> },
                      { path: 'campaigns', element: <AdminCampaignsPage /> },
                      { path: 'shops', element: <AdminShopsPage /> },
                      { path: 'curators', element: <AdminCuratorsPage /> },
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
                  { path: 'automation', element: <SellerAutomationPage /> },
                  { path: 'returns', element: <SellerReturnsPage /> },
                  { path: 'audit-logs', element: <SellerAuditLogPage /> },
                  { path: 'posts', element: <SellerPostsPage /> },
                  { path: 'orders', element: <SellerOrdersPage /> },
                  { path: 'orders/:id', element: <SellerOrderDetailPage /> },
                  { path: 'promotions', element: <SellerMarketingPage /> },
                  { path: 'finance', element: <SellerFinancePage /> },
                  { path: 'analytics', element: <SellerAnalyticsPage /> },
                  { path: 'reviews', element: <SellerReviewsPage /> },
                  { path: 'chat', element: <ChatPage /> },
                  { path: 'ai', element: <SellerAiPage /> },
                  { path: 'studio', element: <SellerStudioPage /> },
                  { path: 'insights', element: <SellerInsightsPage /> },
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toaster
          richColors
          position="top-center"
          toastOptions={{ style: { fontFamily: 'var(--font-body)' } }}
        />
      </QueryClientProvider>
    </I18nProvider>
  </StrictMode>,
);
