import { Module } from '@nestjs/common';
import { AiModule } from '../core/ai.module.js';
import { BuyerAssistantController } from './buyer-assistant.controller.js';
import { BuyerAssistantService } from './buyer-assistant.service.js';

@Module({
  imports: [AiModule],
  controllers: [BuyerAssistantController],
  providers: [BuyerAssistantService],
})
export class BuyerAssistantModule {}
