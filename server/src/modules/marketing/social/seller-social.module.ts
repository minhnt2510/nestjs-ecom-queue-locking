import { Module } from '@nestjs/common';
import { NotificationModule } from '../../communication/notification/notification.module.js';
import { SellerSocialController } from './seller-social.controller.js';
import { SellerSocialService } from './seller-social.service.js';
import { SellerFollowService } from './seller-follow.service.js';
import { SocialFeedService } from './social-feed.service.js';
import { PostCommentService } from './post-comment.service.js';

@Module({
  imports: [NotificationModule],
  controllers: [SellerSocialController],
  providers: [
    SellerSocialService,
    SellerFollowService,
    SocialFeedService,
    PostCommentService,
  ],
  exports: [SellerSocialService, SellerFollowService, SocialFeedService],
})
export class SellerSocialModule {}
