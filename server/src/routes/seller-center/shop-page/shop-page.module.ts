import { Module } from '@nestjs/common';
import { PublicShopPageController } from './shop-page.controller.js';
import { ShopPageService } from './shop-page.service.js';

@Module({
  controllers: [PublicShopPageController],
  providers: [ShopPageService],
})
export class ShopPageModule {}
