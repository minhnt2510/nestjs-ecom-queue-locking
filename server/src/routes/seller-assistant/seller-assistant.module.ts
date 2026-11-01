import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module.js';
import { FinanceModule } from '../finance/finance.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { SellerAssistantController } from './seller-assistant.controller.js';
import { SellerAssistantService } from './seller-assistant.service.js';

@Module({
  imports: [AiModule, FinanceModule, NotificationModule],
  controllers: [SellerAssistantController],
  providers: [SellerAssistantService],
})
export class SellerAssistantModule {}
