import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { LlmClient } from './llm.client.js';
import { ShoppingAssistantService } from './shopping-assistant.service.js';
import { SearchIntentService } from './search-intent.service.js';
import { BuyerAssistantController } from './buyer-assistant/buyer-assistant.controller.js';
import { BuyerAssistantService } from './buyer-assistant/buyer-assistant.service.js';

/** Lõi AI và trợ lý mua sắm cho người mua. */
@Module({
  controllers: [AiController, BuyerAssistantController],
  providers: [
    LlmClient,
    AiService,
    SearchIntentService,
    ShoppingAssistantService,
    BuyerAssistantService,
  ],
  exports: [LlmClient, AiService, ShoppingAssistantService],
})
export class AiModule {}
