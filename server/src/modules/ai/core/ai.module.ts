import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { LlmClient } from './llm.client.js';
import { ShoppingAssistantService } from './shopping-assistant.service.js';
import { SearchIntentService } from './search-intent.service.js';
import { BuyerAssistantController } from './buyer-assistant/buyer-assistant.controller.js';
import { BuyerAssistantService } from './buyer-assistant/buyer-assistant.service.js';
import { BuyerAiController, ProductAiController } from '../insights/product-ai.controller.js';
import { ProductAiService } from '../insights/product-ai.service.js';

/** Lõi AI và trợ lý mua sắm cho người mua. */
@Module({
  controllers: [AiController, BuyerAssistantController, ProductAiController, BuyerAiController],
  providers: [
    LlmClient,
    AiService,
    SearchIntentService,
    ShoppingAssistantService,
    BuyerAssistantService,
    ProductAiService,
  ],
  exports: [LlmClient, AiService, ShoppingAssistantService],
})
export class AiModule {}
