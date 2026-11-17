import { Module } from '@nestjs/common';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { LlmClient } from './llm.client.js';
import { ShoppingAssistantService } from './shopping-assistant.service.js';

@Module({
  controllers: [AiController],
  providers: [LlmClient, AiService, ShoppingAssistantService],
  exports: [LlmClient, AiService, ShoppingAssistantService],
})
export class AiModule {}
