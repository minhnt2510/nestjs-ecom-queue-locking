import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { GoogleCallbackRedirectController } from './modules/identity/auth/google-callback-redirect.controller.js';
import { HealthController } from './modules/platform/health/health.controller.js';
import { CoreModule } from './core/core.module.js';
import { DomainModule } from './domain/domain.module.js';
import { AuthGuard } from './core/guards/auth.guard.js';
import { PermissionGuard } from './core/guards/permission.guard.js';
// Tài khoản, phân quyền, nhật ký
import { AuthModule } from './modules/identity/auth/auth.module.js';
import { ProfileModule } from './modules/identity/profile/profile.module.js';
import { AccessControlModule } from './modules/identity/access-control/access-control.module.js';
import { SubAccountModule } from './modules/identity/sub-account/sub-account.module.js';
import { UserModule } from './modules/identity/user/user.module.js';
// Sản phẩm, danh mục, kho
import { BrandModule } from './modules/catalog/brand/brand.module.js';
import { CatalogModule } from './modules/catalog/bulk/catalog.module.js';
import { CategoryModule } from './modules/catalog/category/category.module.js';
import { InventoryModule } from './modules/catalog/inventory/inventory.module.js';
import { ProductModule } from './modules/catalog/product/product.module.js';
import { ReviewModule } from './modules/catalog/review/review.module.js';
import { WishlistModule } from './modules/catalog/wishlist/wishlist.module.js';
// Giỏ hàng, đặt hàng, thanh toán
import { AddressModule } from './modules/ordering/address/address.module.js';
import { CartModule } from './modules/ordering/cart/cart.module.js';
import { OrderModule } from './modules/ordering/order/order.module.js';
import { PaymentModule } from './modules/ordering/payment/payment.module.js';
// Vận chuyển, giao nhận, trả hàng
import { FulfillmentModule } from './modules/logistics/fulfillment/fulfillment.module.js';
import { ReturnsModule } from './modules/logistics/returns/returns.module.js';
import { ShippingModule } from './modules/logistics/shipping/shipping.module.js';
// Khuyến mãi, chiến dịch, mạng xã hội
import { CampaignModule } from './modules/marketing/campaign/campaign.module.js';
import { PromotionModule } from './modules/marketing/promotion/promotion.module.js';
import { SellerSocialModule } from './modules/marketing/social/seller-social.module.js';
// Kênh người bán
import { CustomersModule } from './modules/shop/customers/customers.module.js';
import { PerformanceModule } from './modules/shop/performance/performance.module.js';
import { ShopPageModule } from './modules/shop/page/shop-page.module.js';
import { ShopSettingsModule } from './modules/shop/settings/shop-settings.module.js';
// Tài chính, thống kê, rủi ro
import { AnalyticsModule } from './modules/finance/analytics/analytics.module.js';
import { FinanceModule } from './modules/finance/wallet/finance.module.js';
import { RiskModule } from './modules/finance/risk/risk.module.js';
// Dịch vụ AI
import { AiModule } from './modules/ai/core/ai.module.js';
import { BuyerAssistantModule } from './modules/ai/buyer-assistant/buyer-assistant.module.js';
import { SellerAssistantModule } from './modules/ai/seller-assistant/seller-assistant.module.js';
// Trò chuyện, thông báo
import { ChatModule } from './modules/communication/chat/chat.module.js';
import { NotificationModule } from './modules/communication/notification/notification.module.js';
// Hạ tầng dùng chung: media, ngôn ngữ, hàng đợi
import { JobsModule } from './modules/platform/jobs/jobs.module.js';
import { LanguageModule } from './modules/platform/language/language.module.js';
import { MediaModule } from './modules/platform/media/media.module.js';

@Module({
  imports: [
    CoreModule,
    DomainModule,
    AuthModule,
    LanguageModule,
    AccessControlModule,
    ProfileModule,
    UserModule,
    MediaModule,
    BrandModule,
    CategoryModule,
    ProductModule,
    CartModule,
    OrderModule,
    ReviewModule,
    WishlistModule,
    PromotionModule,
    ChatModule,
    FinanceModule,
    AnalyticsModule,
    ShopSettingsModule,
    SubAccountModule,
    NotificationModule,
    AddressModule,
    PaymentModule,
    AiModule,
    SellerSocialModule,
    RiskModule,
    InventoryModule,
    JobsModule,
    ShippingModule,
    FulfillmentModule,
    CampaignModule,
    CustomersModule,
    ShopPageModule,
    PerformanceModule,
    ReturnsModule,
    CatalogModule,
    SellerAssistantModule,
    BuyerAssistantModule,
  ],
  controllers: [GoogleCallbackRedirectController, HealthController],
  providers: [
    {
      provide: APP_GUARD,
      useClass: AuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionGuard,
    },
  ],
})
export class AppModule {}
