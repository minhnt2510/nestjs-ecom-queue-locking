import { Module } from '@nestjs/common';
import {
  PromotionController,
  PublicPromotionController,
} from './promotion.controller.js';
import { PromotionService } from './promotion.service.js';

@Module({
  controllers: [PromotionController, PublicPromotionController],
  providers: [PromotionService],
  exports: [PromotionService],
})
export class PromotionModule {}
