import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  ParseIntPipe,
  Body,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { SellerSocialService } from './seller-social.service.js';
import {
  CreatePostCommentDto,
  CreateSellerPostDto,
  UpdateSellerPostDto,
} from './dto/seller-social.dto.js';
import { PostCommentService } from './post-comment.service.js';
import { SellerFollowService } from './seller-follow.service.js';
import { SocialFeedService } from './social-feed.service.js';

@ApiTags('seller-social')
@Controller()
export class SellerSocialController {
  constructor(
    private readonly service: SellerSocialService,
    private readonly follows: SellerFollowService,
    private readonly feed: SocialFeedService,
    private readonly comments: PostCommentService,
  ) {}

  // ── FOLLOW ────────────────────────────────────────────────────────────────

  /** Follow một seller */
  @Post('sellers/:id/follow')
  follow(
    @Param('id', ParseIntPipe) sellerId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.follows.follow(sellerId, user);
  }

  /** Unfollow một seller */
  @Delete('sellers/:id/follow')
  unfollow(
    @Param('id', ParseIntPipe) sellerId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.follows.unfollow(sellerId, user);
  }

  /** Trạng thái follow của tôi với shop này */
  @Get('sellers/:id/follow-status')
  followStatus(
    @Param('id', ParseIntPipe) sellerId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.follows.getFollowStatus(sellerId, user.sub);
  }

  /** Danh sách seller tôi đang follow */
  @Get('me/following')
  myFollowing(@CurrentUser() user: AuthUser) {
    return this.follows.getMyFollowing(user.sub);
  }

  // ── POSTS (SELLER) ────────────────────────────────────────────────────────

  /** Seller tạo bài đăng mới */
  @Post('seller/posts')
  createPost(@Body() dto: CreateSellerPostDto, @CurrentUser() user: AuthUser) {
    return this.service.createPost(dto, user);
  }

  /** Seller xem posts của chính mình */
  @Get('seller/posts')
  myPosts(
    @CurrentUser() user: AuthUser,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.getMyPosts(
      user.sub,
      Number(page ?? 1),
      Number(limit ?? 10),
    );
  }

  /** Seller cập nhật bài đăng */
  @Put('seller/posts/:id')
  updatePost(
    @Param('id', ParseIntPipe) postId: number,
    @Body() dto: UpdateSellerPostDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.updatePost(postId, dto, user);
  }

  /** GĐ7.5: thích / bỏ thích bài đăng (cần đăng nhập, mỗi người một lượt) */
  @Post('posts/:id/like')
  likePost(
    @Param('id', ParseIntPipe) postId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.likePost(postId, user.sub);
  }

  // ── BÌNH LUẬN ─────────────────────────────────────────────────────────────

  /** Bình luận của một bài đăng (ai cũng xem được), mới nhất trước */
  @IsPublic()
  @Get('posts/:id/comments')
  listComments(
    @Param('id', ParseIntPipe) postId: number,
    @Query('cursor') cursor?: string,
  ) {
    return this.comments.list(postId, cursor ? Number(cursor) : undefined);
  }

  /** Viết bình luận (cần đăng nhập) */
  @Post('posts/:id/comments')
  addComment(
    @Param('id', ParseIntPipe) postId: number,
    @Body() dto: CreatePostCommentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.comments.create(postId, dto.content, user);
  }

  /** Xóa bình luận: người viết, shop đăng bài hoặc quản trị viên */
  @Delete('posts/:id/comments/:commentId')
  deleteComment(
    @Param('id', ParseIntPipe) postId: number,
    @Param('commentId', ParseIntPipe) commentId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.comments.remove(postId, commentId, user);
  }

  /** Xóa bài đăng (soft-delete) */
  @Delete('seller/posts/:id')
  deletePost(
    @Param('id', ParseIntPipe) postId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.deletePost(postId, user);
  }

  // ── POSTS (PUBLIC) ────────────────────────────────────────────────────────

  /** Xem bài đăng của 1 shop cụ thể (public) */
  @IsPublic()
  @Get('sellers/:id/posts')
  posts(
    @Param('id', ParseIntPipe) sellerId: number,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('userId') userId?: string,
  ) {
    return this.feed.getSellerPosts(
      sellerId,
      Number(page ?? 1),
      Number(limit ?? 10),
      userId ? Number(userId) : undefined,
    );
  }

  // ── FEED (TIER 3 TAB SEGMENTATION & DIVERSITY) ───────────────────────────

  /** Bảng tin thương hiệu: Dành cho bạn / Đang theo dõi */
  @IsPublic()
  @Get('feed')
  getFeed(
    @CurrentUser() user?: AuthUser,
    @Query('tab') tab?: 'FOR_YOU' | 'FOLLOWING',
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.feed.getFeed(
      user?.sub,
      tab ?? 'FOR_YOU',
      cursor ? Number(cursor) : undefined,
      Number(limit ?? 20),
    );
  }

  // ── EXPLORE ───────────────────────────────────────────────────────────────

  /** Khám phá sellers chưa follow (cho phép cả khách vãng lai) */
  @IsPublic()
  @Get('sellers/explore')
  exploreSellers(
    @CurrentUser() user: AuthUser | undefined,
    @Query('keyword') keyword?: string,
  ) {
    return this.follows.exploreSellers(user?.sub, keyword);
  }

  /** Featured sellers cho trang chủ (public) */
  @IsPublic()
  @Get('sellers/featured-social')
  featuredSellers(@Query('userId') userId?: string) {
    return this.follows.getFeaturedSellers(userId ? Number(userId) : undefined);
  }
}
