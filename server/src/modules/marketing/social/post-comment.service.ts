import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { NotificationService } from '../../communication/notification/notification.service.js';

const PAGE_SIZE = 20;

const COMMENT_SELECT = {
  id: true,
  postId: true,
  content: true,
  createdAt: true,
  user: { select: { id: true, name: true, avatar: true } },
} as const;

/** Bình luận dưới bài đăng của shop trên bảng tin. */
@Injectable()
export class PostCommentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationService,
  ) {}

  private async getPost(postId: number) {
    const post = await this.prisma.sellerPost.findUnique({
      where: { id: postId },
      select: { id: true, sellerId: true, deletedAt: true },
    });
    if (!post || post.deletedAt)
      throw new NotFoundException('Bài đăng không tồn tại');
    return post;
  }

  /**
   * Danh sách bình luận, mới nhất trước, phân trang bằng con trỏ (id bình luận cuối của trang trước).
   * Đánh dấu `isAuthor` (chính shop đăng bài) và `isBuyer` (đã có đơn giao thành công từ shop này).
   */
  async list(postId: number, cursor?: number) {
    const post = await this.getPost(postId);
    const rows = await this.prisma.sellerPostComment.findMany({
      where: { postId, ...(cursor ? { id: { lt: cursor } } : {}) },
      orderBy: { id: 'desc' },
      take: PAGE_SIZE + 1,
      select: COMMENT_SELECT,
    });
    const hasMore = rows.length > PAGE_SIZE;
    const page = hasMore ? rows.slice(0, PAGE_SIZE) : rows;
    const buyers = await this.verifiedBuyers(
      post.sellerId,
      page.map((c) => c.user.id),
    );
    const total = await this.prisma.sellerPostComment.count({
      where: { postId },
    });
    return {
      data: page.map((c) => ({
        ...c,
        isAuthor: c.user.id === post.sellerId,
        isBuyer: buyers.has(c.user.id),
      })),
      total,
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }

  async create(postId: number, content: string, user: AuthUser) {
    const text = content.trim();
    if (!text) throw new BadRequestException('Nội dung bình luận trống');
    const post = await this.getPost(postId);
    const comment = await this.prisma.sellerPostComment.create({
      data: { postId, userId: user.sub, content: text },
      select: COMMENT_SELECT,
    });
    // Báo cho shop khi có người khác bình luận; lỗi gửi thông báo không làm hỏng bình luận.
    if (post.sellerId !== user.sub) {
      await this.notifications
        .notify({
          userId: post.sellerId,
          type: 'SYSTEM',
          title: `${comment.user.name} đã bình luận bài đăng của shop`,
          message: text.slice(0, 120),
          referenceId: postId,
          referenceType: 'SELLER_POST',
        })
        .catch(() => undefined);
    }
    const buyers = await this.verifiedBuyers(post.sellerId, [user.sub]);
    return {
      ...comment,
      isAuthor: user.sub === post.sellerId,
      isBuyer: buyers.has(user.sub),
    };
  }

  /** Người viết, shop đăng bài hoặc quản trị viên được xóa bình luận. */
  async remove(postId: number, commentId: number, user: AuthUser) {
    const post = await this.getPost(postId);
    const comment = await this.prisma.sellerPostComment.findFirst({
      where: { id: commentId, postId },
      select: { id: true, userId: true },
    });
    if (!comment) throw new NotFoundException('Bình luận không tồn tại');
    const allowed =
      comment.userId === user.sub ||
      post.sellerId === user.sub ||
      user.roleName === 'ADMIN';
    if (!allowed) throw new ForbiddenException('Không có quyền xóa bình luận');
    await this.prisma.sellerPostComment.delete({ where: { id: commentId } });
    return { success: true };
  }

  /** Số bình luận của nhiều bài (dùng khi dựng bảng tin). */
  async counts(postIds: number[]) {
    if (!postIds.length) return new Map<number, number>();
    const rows = await this.prisma.sellerPostComment.groupBy({
      by: ['postId'],
      where: { postId: { in: postIds } },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.postId, r._count._all]));
  }

  private async verifiedBuyers(sellerId: number, userIds: number[]) {
    if (!userIds.length) return new Set<number>();
    const orders = await this.prisma.order.findMany({
      where: {
        sellerId,
        userId: { in: [...new Set(userIds)] },
        status: 'DELIVERED',
      },
      select: { userId: true },
      distinct: ['userId'],
    });
    return new Set(orders.map((o) => o.userId));
  }
}
