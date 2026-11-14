import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { SellerSocialController } from './seller-social.controller.js';
import { SellerSocialService } from './seller-social.service.js';

@Module({
  imports: [NotificationModule],
  controllers: [SellerSocialController],
  providers: [SellerSocialService],
  exports: [SellerSocialService],
})
export class SellerSocialModule {}
