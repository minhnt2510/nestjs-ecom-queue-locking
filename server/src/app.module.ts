import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { HealthController } from './health.controller.js';
import { AppService } from './app.service.js';
import { SharedModule } from './shared/shared.module.js';
import { AuthGuard } from './shared/guards/auth.guard.js';
import { PermissionGuard } from './shared/guards/permission.guard.js';
// Tài khoản, phân quyền, nhật ký
import { AuditModule } from './routes/identity/audit/audit.module.js';
import { AuthModule } from './routes/identity/auth/auth.module.js';
import { PermissionModule } from './routes/identity/permission/permission.module.js';
import { ProfileModule } from './routes/identity/profile/profile.module.js';
import { RoleModule } from './routes/identity/role/role.module.js';
import { SubAccountModule } from './routes/identity/sub-account/sub-account.module.js';
import { UserModule } from './routes/identity/user/user.module.js';
// Sản phẩm, danh mục, kho
import { BrandModule } from './routes/product-catalog/brand/brand.module.js';
import { CatalogModule } from './routes/product-catalog/catalog/catalog.module.js';
import { CategoryModule } from './routes/product-catalog/category/category.module.js';
import { InventoryModule } from './routes/product-catalog/inventory/inventory.module.js';
import { ProductModule } from './routes/product-catalog/product/product.module.js';
import { ReviewModule } from './routes/product-catalog/review/review.module.js';
import { WishlistModule } from './routes/product-catalog/wishlist/wishlist.module.js';
// Giỏ hàng, đặt hàng, thanh toán
import { AddressModule } from './routes/ordering/address/address.module.js';
import { CartModule } from './routes/ordering/cart/cart.module.js';
import { OrderModule } from './routes/ordering/order/order.module.js';
import { PaymentModule } from './routes/ordering/payment/payment.module.js';
// Vận chuyển, giao nhận, trả hàng
import { FulfillmentModule } from './routes/logistics/fulfillment/fulfillment.module.js';
import { ReturnsModule } from './routes/logistics/returns/returns.module.js';
import { ShippingModule } from './routes/logistics/shipping/shipping.module.js';
// Khuyến mãi, chiến dịch, mạng xã hội
import { AdminCampaignModule } from './routes/marketing/admin-campaign/admin-campaign.module.js';
import { CampaignModule } from './routes/marketing/campaign/campaign.module.js';
import { CuratorModule } from './routes/marketing/curator/curator.module.js';
import { PromotionModule } from './routes/marketing/promotion/promotion.module.js';
import { SellerSocialModule } from './routes/marketing/seller-social/seller-social.module.js';
// Kênh người bán
import { AutomationModule } from './routes/seller-center/automation/automation.module.js';
import { CustomersModule } from './routes/seller-center/customers/customers.module.js';
import { PerformanceModule } from './routes/seller-center/performance/performance.module.js';
import { ShopPageModule } from './routes/seller-center/shop-page/shop-page.module.js';
import { ShopSettingsModule } from './routes/seller-center/shop-settings/shop-settings.module.js';
// Tài chính, thống kê, rủi ro
import { AnalyticsModule } from './routes/finance-analytics/analytics/analytics.module.js';
import { FinanceModule } from './routes/finance-analytics/finance/finance.module.js';
import { RiskModule } from './routes/finance-analytics/risk/risk.module.js';
// Dịch vụ AI
import { AiModule } from './routes/ai-services/ai/ai.module.js';
import { BuyerAssistantModule } from './routes/ai-services/buyer-assistant/buyer-assistant.module.js';
import { InsightsModule } from './routes/ai-services/insights/insights.module.js';
import { SellerAssistantModule } from './routes/ai-services/seller-assistant/seller-assistant.module.js';
import { StudioModule } from './routes/ai-services/studio/studio.module.js';
// Trò chuyện, thông báo
import { ChatModule } from './routes/communication/chat/chat.module.js';
import { NotificationModule } from './routes/communication/notification/notification.module.js';
// Hạ tầng dùng chung: media, ngôn ngữ, hàng đợi
import { JobsModule } from './routes/platform/jobs/jobs.module.js';
import { LanguageModule } from './routes/platform/language/language.module.js';
import { MediaModule } from './routes/platform/media/media.module.js';

@Module({
  imports: [
    SharedModule,
    AuthModule,
    LanguageModule,
    RoleModule,
    PermissionModule,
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
    CuratorModule,
    AutomationModule,
    RiskModule,
    StudioModule,
    InsightsModule,
    InventoryModule,
    JobsModule,
    AuditModule,
    ShippingModule,
    FulfillmentModule,
    CampaignModule,
    AdminCampaignModule,
    CustomersModule,
    ShopPageModule,
    PerformanceModule,
    ReturnsModule,
    CatalogModule,
    SellerAssistantModule,
    BuyerAssistantModule,
  ],
  controllers: [AppController, HealthController],
  providers: [
    AppService,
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
