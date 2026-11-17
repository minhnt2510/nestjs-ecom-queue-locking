import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { SellerSocialService } from './seller-social.service.js';
import { POST_INCLUDE } from './seller-social.types.js';

/** GĐ7.5: bài đã đăng (bài hẹn giờ chưa tới giờ không hiện với người mua). */
const PUBLISHED = { publishedAt: { not: null } } as const;

/** Bảng tin: bài của các shop đang theo dõi và bài của một shop. */
@Injectable()
export class SocialFeedService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly posts: SellerSocialService,
  ) {}

  async getFeed(
    userId?: number,
    tab: 'FOR_YOU' | 'FOLLOWING' = 'FOR_YOU',
    cursor?: number,
    limit = 20,
  ) {
    let followingIds: number[] = [];
    if (userId) {
      const following = await this.prisma.sellerFollow.findMany({
        where: { followerId: userId },
        select: { sellerId: true },
      });
      followingIds = following.map((f) => f.sellerId);
    }

    const followSet = new Set(followingIds);

    // Nếu chọn tab FOLLOWING mà chưa follow ai hoặc chưa đăng nhập
    if (tab === 'FOLLOWING') {
      if (!userId || followingIds.length === 0) {
        return {
          data: [],
          nextCursor: null,
          hasMore: false,
          isFollowingEmpty: true,
        };
      }
    }

    // Xác định tập bài cần lấy
    const whereCondition: any = { deletedAt: null, ...PUBLISHED };
    if (tab === 'FOLLOWING') {
      whereCondition.sellerId = { in: followingIds };
    }
    if (cursor) {
      whereCondition.id = { lt: cursor };
    }

    // Lấy bài đăng sắp xếp theo Ghim trước, sau đó là thời gian
    const rawPosts = await this.prisma.sellerPost.findMany({
      where: whereCondition,
      include: POST_INCLUDE,
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      take: (limit + 1) * 2, // Lấy dư để chạy thuật toán Diversity interleaving
    });

    // Thuật toán Diversity: Tránh để 2 bài của cùng 1 shop đứng cạnh nhau liên tiếp
    const diversified: typeof rawPosts = [];
    const pool = [...rawPosts];

    while (pool.length > 0 && diversified.length < limit + 1) {
      const lastSellerId =
        diversified.length > 0
          ? diversified[diversified.length - 1].sellerId
          : null;
      const nextIdx = pool.findIndex((p) => p.sellerId !== lastSellerId);
      if (nextIdx !== -1) {
        diversified.push(pool.splice(nextIdx, 1)[0]);
      } else {
        diversified.push(pool.shift()!);
      }
    }

    const hasMore = diversified.length > limit;
    const data = hasMore ? diversified.slice(0, limit) : diversified;
    const nextCursor =
      hasMore && data.length > 0 ? data[data.length - 1].id : null;

    const enriched = (await this.posts.enrich(data, userId)).map((p) => ({
      ...p,
      isFollowing: followSet.has(p.sellerId),
    }));

    return { data: enriched, nextCursor, hasMore, isFollowingEmpty: false };
  }

  async getSellerPosts(
    sellerId: number,
    page: number,
    limit: number,
    currentUserId?: number,
  ) {
    const [data, total] = await Promise.all([
      this.prisma.sellerPost.findMany({
        where: { sellerId, deletedAt: null, ...PUBLISHED },
        include: POST_INCLUDE,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.sellerPost.count({
        where: { sellerId, deletedAt: null, ...PUBLISHED },
      }),
    ]);

    let isFollowing = false;
    if (currentUserId) {
      const follow = await this.prisma.sellerFollow.findUnique({
        where: { followerId_sellerId: { followerId: currentUserId, sellerId } },
      });
      isFollowing = !!follow;
    }

    return {
      data: (await this.posts.enrich(data, currentUserId)).map((p) => ({
        ...p,
        isFollowing,
      })),
      total,
      page,
      limit,
    };
  }
}
