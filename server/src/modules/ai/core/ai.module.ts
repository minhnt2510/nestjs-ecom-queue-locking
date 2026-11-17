import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { LlmClient } from './llm.client.js';
import { ShoppingAssistantService } from './shopping-assistant.service.js';
import { SearchIntentService } from './search-intent.service.js';

@Module({
  controllers: [AiController],
  providers: [
    LlmClient,
    AiService,
    SearchIntentService,
    ShoppingAssistantService,
  ],
  exports: [LlmClient, AiService, ShoppingAssistantService],
})
export class AiModule {}
