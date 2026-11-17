import { Global, Module } from '@nestjs/common';
import { PrismaService } from './services/prisma.service.js';
import { MailService } from './services/mail.service.js';
import { LanguageRepository } from './repositories/language.repository.js';
import { PermissionRepository } from './repositories/permission.repository.js';
import { RefreshTokenRepository } from './repositories/refresh-token.repository.js';
import { RoleRepository } from './repositories/role.repository.js';
import { UserRepository } from './repositories/user.repository.js';
import { VerificationCodeRepository } from './repositories/verification-code.repository.js';
import { BrandRepository } from './repositories/brand.repository.js';
import { BrandTranslationRepository } from './repositories/brand-translation.repository.js';
import { CategoryRepository } from './repositories/category.repository.js';
import { CategoryTranslationRepository } from './repositories/category-translation.repository.js';
import { ProductRepository } from './repositories/product.repository.js';
import { ProductReadRepository } from './repositories/product-read.repository.js';
import { ProductSkuRepository } from './repositories/product-sku.repository.js';
import { CartRepository } from './repositories/cart.repository.js';
import { OrderRepository } from './repositories/order.repository.js';
import { OrderCheckoutRepository } from './repositories/order-checkout.repository.js';
import { OrderStatusRepository } from './repositories/order-status.repository.js';
import { ReviewRepository } from './repositories/review.repository.js';
import { WishlistRepository } from './repositories/wishlist.repository.js';
import { PromotionRepository } from './repositories/promotion.repository.js';
import { ConversationRepository } from './repositories/conversation.repository.js';
import { WalletRepository } from './repositories/wallet.repository.js';
import { NotificationRepository } from './repositories/notification.repository.js';
import { UserAddressRepository } from './repositories/user-address.repository.js';
import { ConfigModule } from './config/config.module.js';
import { MessageService } from './messages/index.js';
import { PermissionCacheService } from './services/permission-cache.service.js';
import { JobRunnerService } from './jobs/job-runner.service.js';
import { DomainEventsService } from './events/domain-events.service.js';
import { PricingService } from './pricing/pricing.service.js';
import { ShippingService } from './shipping/shipping.service.js';
import { InventoryService } from './inventory/inventory.service.js';

const sharedServices = [
  PrismaService,
  UserRepository,
  RoleRepository,
  RefreshTokenRepository,
  VerificationCodeRepository,
  LanguageRepository,
  PermissionRepository,
  BrandRepository,
  BrandTranslationRepository,
  CategoryRepository,
  CategoryTranslationRepository,
  ProductRepository,
  ProductReadRepository,
  ProductSkuRepository,
  CartRepository,
  OrderRepository,
  OrderCheckoutRepository,
  OrderStatusRepository,
  ReviewRepository,
  WishlistRepository,
  PromotionRepository,
  ConversationRepository,
  WalletRepository,
  NotificationRepository,
  UserAddressRepository,
  MailService,
  MessageService,
  PermissionCacheService,
  // GĐ1: hàng đợi công việc, outbox, nhật ký thao tác, sổ kho
  JobRunnerService,
  DomainEventsService,
  PricingService,
  ShippingService,
  InventoryService,
];

import { APP_INTERCEPTOR } from '@nestjs/core';
import { LanguageInterceptor } from './interceptors/language.interceptor.js';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    ...sharedServices,
    {
      provide: APP_INTERCEPTOR,
      useClass: LanguageInterceptor,
    },
  ],
  exports: [...sharedServices, ConfigModule],
})
export class SharedModule {}
