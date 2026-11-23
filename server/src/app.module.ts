import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { GoogleCallbackRedirectController } from './modules/identity/auth/google-callback-redirect.controller.js';
import { HealthController } from './modules/platform/health/health.controller.js';
import { CoreModule } from './core/core.module.js';
import { DomainModule } from './domain/domain.module.js';
import { AuthGuard } from './core/guards/auth.guard.js';
import { PermissionGuard } from './core/guards/permission.guard.js';
// Tài khoản
import { AuthModule } from './modules/identity/auth/auth.module.js';
import { UserModule } from './modules/identity/user/user.module.js';
// Sản phẩm, danh mục, kho
import { CatalogModule } from './modules/catalog/bulk/catalog.module.js';
import { CategoryModule } from './modules/catalog/category/category.module.js';
import { ProductModule } from './modules/catalog/product/product.module.js';
import { ReviewModule } from './modules/catalog/review/review.module.js';
// Giỏ hàng, đặt hàng, thanh toán
import { CartModule } from './modules/ordering/cart/cart.module.js';
import { OrderModule } from './modules/ordering/order/order.module.js';
import { PaymentModule } from './modules/ordering/payment/payment.module.js';
// Vận chuyển, giao nhận, trả hàng
import { ReturnsModule } from './modules/logistics/returns/returns.module.js';
import { ShippingModule } from './modules/logistics/shipping/shipping.module.js';
// Khuyến mãi, bảng tin
import { PromotionModule } from './modules/marketing/promotion/promotion.module.js';
import { SellerSocialModule } from './modules/marketing/social/seller-social.module.js';
// Kênh người bán
import { ShopSettingsModule } from './modules/shop/settings/shop-settings.module.js';
// Tài chính, thống kê
import { AnalyticsModule } from './modules/finance/analytics/analytics.module.js';
import { FinanceModule } from './modules/finance/wallet/finance.module.js';
// Dịch vụ AI
import { AiModule } from './modules/ai/core/ai.module.js';
import { SellerAssistantModule } from './modules/ai/seller-assistant/seller-assistant.module.js';
// Trò chuyện, thông báo
import { ChatModule } from './modules/communication/chat/chat.module.js';
import { NotificationModule } from './modules/communication/notification/notification.module.js';
// Hạ tầng dùng chung: media, hàng đợi
import { JobsModule } from './modules/platform/jobs/jobs.module.js';
import { MediaModule } from './modules/platform/media/media.module.js';

@Module({
  imports: [
    CoreModule,
    DomainModule,
    AuthModule,
    UserModule,
    MediaModule,
    CategoryModule,
    ProductModule,
    CartModule,
    OrderModule,
    ReviewModule,
    PromotionModule,
    ChatModule,
    FinanceModule,
    AnalyticsModule,
    ShopSettingsModule,
    NotificationModule,
    PaymentModule,
    AiModule,
    SellerSocialModule,
    JobsModule,
    ShippingModule,
    ReturnsModule,
    CatalogModule,
    SellerAssistantModule,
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
