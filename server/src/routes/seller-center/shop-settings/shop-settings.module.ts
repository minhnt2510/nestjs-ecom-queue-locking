import { Module } from '@nestjs/common';
import { ShopSettingsController } from './shop-settings.controller.js';
import { ShopsController } from './shops.controller.js';
import { ShopSettingsService } from './shop-settings.service.js';

@Module({
  controllers: [ShopSettingsController, ShopsController],
  providers: [ShopSettingsService],
  exports: [ShopSettingsService],
})
export class ShopSettingsModule {}
