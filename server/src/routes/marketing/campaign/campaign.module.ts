import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import {
  PublicCampaignController,
  SellerCampaignController,
} from './campaign.controller.js';
import { CampaignService } from './campaign.service.js';

/** GĐ6 chiến dịch sàn. `CampaignService` được export để module Admin (Codex, A5) gọi. */
@Module({
  imports: [NotificationModule],
  controllers: [SellerCampaignController, PublicCampaignController],
  providers: [CampaignService],
  exports: [CampaignService],
})
export class CampaignModule {}
