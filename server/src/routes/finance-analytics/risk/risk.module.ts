import { Module } from '@nestjs/common';
import { AiModule } from '../../ai-services/ai/ai.module.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { RiskController } from './risk.controller.js';
import { RiskService } from './risk.service.js';

@Module({
  imports: [AiModule, NotificationModule],
  controllers: [RiskController],
  providers: [RiskService],
  exports: [RiskService],
})
export class RiskModule {}
