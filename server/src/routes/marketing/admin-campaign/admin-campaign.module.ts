import { Module } from '@nestjs/common';
import { CampaignModule } from '../campaign/campaign.module.js';
import { AdminCampaignController } from './admin-campaign.controller.js';

@Module({ imports: [CampaignModule], controllers: [AdminCampaignController] })
export class AdminCampaignModule {}
