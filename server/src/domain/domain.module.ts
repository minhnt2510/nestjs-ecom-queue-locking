import { Global, Module } from '@nestjs/common';
import { InventoryService } from './inventory/inventory.service.js';
import { PricingService } from './pricing/pricing.service.js';
import { BrandTranslationRepository } from './repositories/brand-translation.repository.js';
import { BrandRepository } from './repositories/brand.repository.js';
import { CartRepository } from './repositories/cart.repository.js';
import { CategoryTranslationRepository } from './repositories/category-translation.repository.js';
import { CategoryRepository } from './repositories/category.repository.js';
import { ConversationRepository } from './repositories/conversation.repository.js';
import { LanguageRepository } from './repositories/language.repository.js';
import { NotificationRepository } from './repositories/notification.repository.js';
import { OrderCheckoutRepository } from './repositories/order-checkout.repository.js';
import { OrderStatusRepository } from './repositories/order-status.repository.js';
import { OrderRepository } from './repositories/order.repository.js';
import { PermissionRepository } from './repositories/permission.repository.js';
import { ProductReadRepository } from './repositories/product-read.repository.js';
import { ProductSkuRepository } from './repositories/product-sku.repository.js';
import { ProductRepository } from './repositories/product.repository.js';
import { PromotionRepository } from './repositories/promotion.repository.js';
import { RefreshTokenRepository } from './repositories/refresh-token.repository.js';
import { ReviewRepository } from './repositories/review.repository.js';
import { RoleRepository } from './repositories/role.repository.js';
import { UserAddressRepository } from './repositories/user-address.repository.js';
import { UserRepository } from './repositories/user.repository.js';
import { VerificationCodeRepository } from './repositories/verification-code.repository.js';
import { WalletRepository } from './repositories/wallet.repository.js';
import { WishlistRepository } from './repositories/wishlist.repository.js';
import { ShippingService } from './shipping/shipping.service.js';

const providers = [
  InventoryService,
  PricingService,
  BrandTranslationRepository,
  BrandRepository,
  CartRepository,
  CategoryTranslationRepository,
  CategoryRepository,
  ConversationRepository,
  LanguageRepository,
  NotificationRepository,
  OrderCheckoutRepository,
  OrderStatusRepository,
  OrderRepository,
  PermissionRepository,
  ProductReadRepository,
  ProductSkuRepository,
  ProductRepository,
  PromotionRepository,
  RefreshTokenRepository,
  ReviewRepository,
  RoleRepository,
  UserAddressRepository,
  UserRepository,
  VerificationCodeRepository,
  WalletRepository,
  WishlistRepository,
  ShippingService,
];

/** Dịch vụ nghiệp vụ và repository dùng chung giữa nhiều module (giá, kho, vận chuyển, truy vấn dữ liệu). */
@Global()
@Module({ providers, exports: providers })
export class DomainModule {}
