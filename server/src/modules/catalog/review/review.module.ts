import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { ManageReviewController } from './manage-review.controller.js';
import { ReviewController } from './review.controller.js';
import { ReviewReminderService } from './review-reminder.service.js';
import { ReviewService } from './review.service.js';

@Module({
  imports: [NotificationModule],
  controllers: [ReviewController, ManageReviewController],
  providers: [ReviewService, ReviewReminderService],
})
export class ReviewModule {}
