import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import {
  PublicCampaignController,
  SellerCampaignController,
} from './campaign.controller.js';
import { CampaignService } from './campaign.service.js';
import { CampaignReviewService } from './campaign-review.service.js';
import { CampaignRegistrationService } from './campaign-registration.service.js';
import { CampaignPublicService } from './campaign-public.service.js';

/** GĐ6 chiến dịch sàn. `CampaignService` được export để module Admin (Codex, A5) gọi. */
@Module({
  imports: [NotificationModule],
  controllers: [SellerCampaignController, PublicCampaignController],
  providers: [
    CampaignService,
    CampaignReviewService,
    CampaignRegistrationService,
    CampaignPublicService,
  ],
  exports: [CampaignService, CampaignReviewService],
})
export class CampaignModule {}
