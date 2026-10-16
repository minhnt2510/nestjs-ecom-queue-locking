import { Module } from '@nestjs/common';
import { PublicShopPageController, SellerCollectionController } from './shop-page.controller.js';
import { ShopPageService } from './shop-page.service.js';

@Module({
  controllers: [SellerCollectionController, PublicShopPageController],
  providers: [ShopPageService],
})
export class ShopPageModule {}
