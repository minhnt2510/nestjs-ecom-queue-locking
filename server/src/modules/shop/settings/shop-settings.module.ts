import { Module } from '@nestjs/common';
import { ShopSettingsController } from './shop-settings.controller.js';
import { ShopsController } from './shops.controller.js';
import { ShopSettingsService } from './shop-settings.service.js';
import { PublicShopPageController } from './page/shop-page.controller.js';
import { ShopPageService } from './page/shop-page.service.js';

/** Cài đặt gian hàng và trang shop công khai. */
@Module({
  controllers: [
    ShopSettingsController,
    ShopsController,
    PublicShopPageController,
  ],
  providers: [ShopSettingsService, ShopPageService],
  exports: [ShopSettingsService],
})
export class ShopSettingsModule {}
