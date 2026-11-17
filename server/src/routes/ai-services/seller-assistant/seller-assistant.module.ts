import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { FinanceModule } from '../../finance-analytics/finance/finance.module.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { SellerAssistantController } from './seller-assistant.controller.js';
import { SellerAssistantService } from './seller-assistant.service.js';
import { SellerShopDataService } from './seller-shop-data.service.js';

@Module({
  imports: [AiModule, FinanceModule, NotificationModule],
  controllers: [SellerAssistantController],
  providers: [SellerAssistantService, SellerShopDataService],
})
export class SellerAssistantModule {}
