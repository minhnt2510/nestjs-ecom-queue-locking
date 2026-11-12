import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { HealthController } from './health.controller.js';
import { AppService } from './app.service.js';
import { SharedModule } from './shared/shared.module.js';
import { AuthGuard } from './shared/guards/auth.guard.js';
import { PermissionGuard } from './shared/guards/permission.guard.js';
import { AuthModule } from './routes/auth/auth.module.js';
import { LanguageModule } from './routes/language/language.module.js';
import { PermissionModule } from './routes/permission/permission.module.js';
import { ProfileModule } from './routes/profile/profile.module.js';
import { RoleModule } from './routes/role/role.module.js';
import { UserModule } from './routes/user/user.module.js';
import { MediaModule } from './routes/media/media.module.js';
import { BrandModule } from './routes/brand/brand.module.js';
import { CategoryModule } from './routes/category/category.module.js';
import { ProductModule } from './routes/product/product.module.js';
import { CartModule } from './routes/cart/cart.module.js';
import { OrderModule } from './routes/order/order.module.js';
import { ReviewModule } from './routes/review/review.module.js';
import { WishlistModule } from './routes/wishlist/wishlist.module.js';
import { PromotionModule } from './routes/promotion/promotion.module.js';
import { ChatModule } from './routes/chat/chat.module.js';
import { FinanceModule } from './routes/finance/finance.module.js';
import { AnalyticsModule } from './routes/analytics/analytics.module.js';
import { ShopSettingsModule } from './routes/shop-settings/shop-settings.module.js';
import { SubAccountModule } from './routes/sub-account/sub-account.module.js';
import { NotificationModule } from './routes/notification/notification.module.js';
import { AddressModule } from './routes/address/address.module.js';
import { PaymentModule } from './routes/payment/payment.module.js';
import { AiModule } from './routes/ai/ai.module.js';
import { SellerSocialModule } from './routes/seller-social/seller-social.module.js';
import { CuratorModule } from './routes/curator/curator.module.js';
import { AutomationModule } from './routes/automation/automation.module.js';
import { RiskModule } from './routes/risk/risk.module.js';
import { StudioModule } from './routes/studio/studio.module.js';
import { InsightsModule } from './routes/insights/insights.controller.js';
import { InventoryModule } from './routes/inventory/inventory.module.js';
import { JobsModule } from './routes/jobs/jobs.module.js';
import { AuditModule } from './routes/audit/audit.module.js';
import { ShippingModule } from './routes/shipping/shipping.module.js';
import { FulfillmentModule } from './routes/fulfillment/fulfillment.module.js';
import { CampaignModule } from './routes/campaign/campaign.module.js';
import { AdminCampaignModule } from './routes/admin-campaign/admin-campaign.module.js';
import { CustomersModule } from './routes/customers/customers.module.js';
import { ShopPageModule } from './routes/shop-page/shop-page.module.js';
import { PerformanceModule } from './routes/performance/performance.module.js';
import { ReturnsModule } from './routes/returns/returns.module.js';
import { CatalogModule } from './routes/catalog/catalog.module.js';
import { SellerAssistantModule } from './routes/seller-assistant/seller-assistant.module.js';
import { BuyerAssistantModule } from './routes/buyer-assistant/buyer-assistant.module.js';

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
