import { Module } from '@nestjs/common';
import { ManageReviewController } from './manage-review.controller.js';
import { ReviewController } from './review.controller.js';
import { ReviewService } from './review.service.js';

@Module({
  controllers: [ReviewController, ManageReviewController],
  providers: [ReviewService],
})
export class ReviewModule {}
