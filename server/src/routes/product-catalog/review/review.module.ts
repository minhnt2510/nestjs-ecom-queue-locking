import { Module } from '@nestjs/common';
import { AiModule } from '../../ai-services/ai/ai.module.js';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { ManageReviewController } from './manage-review.controller.js';
import { ReviewController } from './review.controller.js';
import { ReviewReminderService } from './review-reminder.service.js';
import { ReviewSummaryService } from './review-summary.service.js';
import { ReviewService } from './review.service.js';

@Module({
  imports: [NotificationModule, AiModule],
  controllers: [ReviewController, ManageReviewController],
  providers: [ReviewService, ReviewReminderService, ReviewSummaryService],
})
export class ReviewModule {}
