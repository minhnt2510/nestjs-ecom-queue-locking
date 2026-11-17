import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { AdminCampaignController } from './admin-campaign.controller.js';
import {
  PublicCampaignController,
  SellerCampaignController,
} from './campaign.controller.js';
import { CampaignService } from './campaign.service.js';
import { CampaignReviewService } from './campaign-review.service.js';
import { CampaignRegistrationService } from './campaign-registration.service.js';
import { CampaignPublicService } from './campaign-public.service.js';

/** GĐ6 chiến dịch sàn: admin tạo/duyệt, shop đăng ký, trang công khai. */
@Module({
  imports: [NotificationModule],
  controllers: [
    AdminCampaignController,
    SellerCampaignController,
    PublicCampaignController,
  ],
  providers: [
    CampaignService,
    CampaignReviewService,
    CampaignRegistrationService,
    CampaignPublicService,
  ],
})
export class CampaignModule {}
