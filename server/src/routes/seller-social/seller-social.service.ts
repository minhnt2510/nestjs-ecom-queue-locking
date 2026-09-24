import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../shared/services/prisma.service.js';
import { NotificationService } from '../notification/notification.service.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import type { CreateSellerPostDto, UpdateSellerPostDto } from './dto/seller-social.dto.js';

const POST_INCLUDE = {
  seller: {
    select: {
      id: true,
      shopName: true,
      name: true,
      avatar: true,
      shopSetting: { select: { logo: true, banner: true } },
      _count: { select: { sellerFollowers: true } },
    },
  },
  product: {
    select: {
      id: true,
      basePrice: true,
      translations: { select: { name: true }, take: 1 },
      skus: { select: { images: true, price: true }, where: { deletedAt: null }, take: 1 },
    },
  },
} as const;

@Injectable()
export class SellerSocialService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  // ── FOLLOW ────────────────────────────────────────────────────────────────

  async follow(sellerId: number, user: AuthUser) {
    const seller = await this.prisma.user.findFirst({
      where: { id: sellerId, role: { name: 'SELLER' }, status: 'ACTIVE' },
      select: { id: true, shopName: true, name: true },
    });
    if (!seller) throw new NotFoundException('Seller không tồn tại');
    if (seller.id === user.sub) throw new ForbiddenException('Không thể tự follow chính mình');

    const existing = await this.prisma.sellerFollow.findUnique({
      where: { followerId_sellerId: { followerId: user.sub, sellerId } },
    });
    if (existing) throw new ConflictException('Đã follow shop này rồi');

    await this.prisma.sellerFollow.create({
      data: { followerId: user.sub, sellerId },
    });

    // Thông báo cho seller biết có người follow
    await this.notificationService.notify({
      userId: sellerId,
      type: 'FOLLOW',
      title: 'Có người theo dõi shop của bạn',
      message: `Một khách hàng vừa theo dõi ${seller.shopName ?? seller.name}`,
      referenceId: user.sub,
      referenceType: 'USER',
    });

    const count = await this.prisma.sellerFollow.count({ where: { sellerId } });
    return { following: true, followersCount: count };
  }

  async unfollow(sellerId: number, user: AuthUser) {
    const existing = await this.prisma.sellerFollow.findUnique({
      where: { followerId_sellerId: { followerId: user.sub, sellerId } },
    });
    if (!existing) throw new NotFoundException('Chưa follow shop này');

    await this.prisma.sellerFollow.delete({
      where: { followerId_sellerId: { followerId: user.sub, sellerId } },
    });

    const count = await this.prisma.sellerFollow.count({ where: { sellerId } });
    return { following: false, followersCount: count };
  }

  async getFollowStatus(sellerId: number, userId: number) {
    const [following, count] = await Promise.all([
      this.prisma.sellerFollow.findUnique({
        where: { followerId_sellerId: { followerId: userId, sellerId } },
      }),
      this.prisma.sellerFollow.count({ where: { sellerId } }),
    ]);
    return { following: !!following, followersCount: count };
  }

  async getMyFollowing(userId: number) {
    const follows = await this.prisma.sellerFollow.findMany({
      where: { followerId: userId },
      include: {
        seller: {
          select: {
            id: true, shopName: true, name: true, avatar: true,
            shopSetting: { select: { logo: true, banner: true, description: true } },
            _count: { select: { sellerFollowers: true, createdProducts: { where: { deletedAt: null, isPublic: true } } } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return follows.map((f) => ({ ...f.seller, isFollowing: true }));
  }

  // ── POSTS ─────────────────────────────────────────────────────────────────

  async createPost(dto: CreateSellerPostDto, user: AuthUser) {
    const post = await this.prisma.sellerPost.create({
      data: {
        sellerId: user.sub,
        type: dto.type as any,
        content: dto.content,
        images: dto.images ?? [],
        productId: dto.productId ?? null,
      },
      include: POST_INCLUDE,
    });

    // Bắn thông báo cho tất cả follower
    const followers = await this.prisma.sellerFollow.findMany({
      where: { sellerId: user.sub },
      select: { followerId: true },
    });

    const shopName = (post.seller as any).shopName ?? (post.seller as any).name;
    const preview = dto.content.slice(0, 80) + (dto.content.length > 80 ? '...' : '');

    await Promise.all(
      followers.map((f) =>
        this.notificationService.notify({
          userId: f.followerId,
          type: 'PRODUCT',
          title: `🏪 ${shopName} vừa đăng bài mới`,
          message: preview,
          referenceId: post.id,
          referenceType: 'SELLER_POST',
        }),
      ),
    );

    return post;
  }

  async getMyPosts(sellerId: number, page: number, limit: number) {
    const [data, total] = await Promise.all([
      this.prisma.sellerPost.findMany({
        where: { sellerId, deletedAt: null },
        include: POST_INCLUDE,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.sellerPost.count({ where: { sellerId, deletedAt: null } }),
    ]);
    return { data, total, page, limit };
  }

  async getSellerPosts(sellerId: number, page: number, limit: number, currentUserId?: number) {
    const [data, total] = await Promise.all([
      this.prisma.sellerPost.findMany({
        where: { sellerId, deletedAt: null },
        include: POST_INCLUDE,
        orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.sellerPost.count({ where: { sellerId, deletedAt: null } }),
    ]);

    let isFollowing = false;
    if (currentUserId) {
      const follow = await this.prisma.sellerFollow.findUnique({
        where: { followerId_sellerId: { followerId: currentUserId, sellerId } },
      });
      isFollowing = !!follow;
    }

    return { data: data.map((p) => ({ ...p, isFollowing })), total, page, limit };
  }

  async updatePost(postId: number, dto: UpdateSellerPostDto, user: AuthUser) {
    const post = await this.prisma.sellerPost.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) throw new NotFoundException('Bài đăng không tồn tại');
    if (post.sellerId !== user.sub) throw new ForbiddenException('Không có quyền sửa bài đăng này');

    if (dto.productId) {
      const product = await this.prisma.product.findFirst({
        where: { id: dto.productId, createdById: user.sub, deletedAt: null },
      });
      if (!product) throw new NotFoundException('Sản phẩm không hợp lệ hoặc không thuộc shop của bạn');
    }

    const updated = await this.prisma.sellerPost.update({
      where: { id: postId },
      data: {
        ...(dto.content !== undefined ? { content: dto.content } : {}),
        ...(dto.type !== undefined ? { type: dto.type } : {}),
        ...(dto.images !== undefined ? { images: dto.images } : {}),
        ...(dto.productId !== undefined ? { productId: dto.productId } : {}),
        ...(dto.isPinned !== undefined ? { isPinned: dto.isPinned } : {}),
      },
      include: POST_INCLUDE,
    });
    return updated;
  }

  async togglePin(postId: number, user: AuthUser) {
    const post = await this.prisma.sellerPost.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) throw new NotFoundException('Bài đăng không tồn tại');
    if (post.sellerId !== user.sub) throw new ForbiddenException('Không có quyền ghim bài đăng này');

    const updated = await this.prisma.sellerPost.update({
      where: { id: postId },
      data: { isPinned: !post.isPinned },
      include: POST_INCLUDE,
    });
    return updated;
  }

  async likePost(postId: number) {
    const post = await this.prisma.sellerPost.findUnique({ where: { id: postId } });
    if (!post || post.deletedAt) throw new NotFoundException('Bài đăng không tồn tại');

    const updated = await this.prisma.sellerPost.update({
      where: { id: postId },
      data: { likesCount: { increment: 1 } },
      select: { id: true, likesCount: true },
    });
    return updated;
  }

  async deletePost(postId: number, user: AuthUser) {
    const post = await this.prisma.sellerPost.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Bài đăng không tồn tại');
    if (post.sellerId !== user.sub) throw new ForbiddenException('Không có quyền xóa bài này');

    await this.prisma.sellerPost.update({
      where: { id: postId },
      data: { deletedAt: new Date() },
    });
    return { success: true };
  }

  // ── FEED ──────────────────────────────────────────────────────────────────

  async getFeed(userId: number, cursor?: number, limit = 20) {
    // Lấy các seller đang follow
    const following = await this.prisma.sellerFollow.findMany({
      where: { followerId: userId },
      select: { sellerId: true },
    });

    let sellerIds = following.map((f) => f.sellerId);

    // Nếu chưa follow ai → lấy top sellers (fallback discovery)
    if (sellerIds.length === 0) {
      const topSellers = await this.prisma.user.findMany({
        where: { role: { name: 'SELLER' }, status: 'ACTIVE' },
        select: { id: true },
        orderBy: { sellerPosts: { _count: 'desc' } },
        take: 10,
      });
      sellerIds = topSellers.map((s) => s.id);
    }

    const posts = await this.prisma.sellerPost.findMany({
      where: {
        sellerId: { in: sellerIds },
        deletedAt: null,
        ...(cursor ? { id: { lt: cursor } } : {}),
      },
      include: POST_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });

    const hasMore = posts.length > limit;
    const data = hasMore ? posts.slice(0, limit) : posts;
    const nextCursor = hasMore ? data[data.length - 1].id : null;

    // Gắn isFollowing
    const followSet = new Set(following.map((f) => f.sellerId));
    const enriched = data.map((p) => ({ ...p, isFollowing: followSet.has(p.sellerId) }));

    return { data: enriched, nextCursor, hasMore };
  }

  // ── EXPLORE ───────────────────────────────────────────────────────────────

  async exploreSellers(userId: number, keyword?: string) {
    const following = await this.prisma.sellerFollow.findMany({
      where: { followerId: userId },
      select: { sellerId: true },
    });
    const followingIds = following.map((f) => f.sellerId);

    const where: any = {
      role: { name: 'SELLER' },
      status: 'ACTIVE',
      id: { notIn: [...followingIds, userId] },
    };

    if (keyword?.trim()) {
      where.shopName = { contains: keyword.trim(), mode: 'insensitive' };
    }

    const sellers = await this.prisma.user.findMany({
      where,
      select: {
        id: true, shopName: true, name: true, avatar: true,
        shopSetting: { select: { logo: true, banner: true, description: true } },
        _count: {
          select: {
            sellerFollowers: true,
            createdProducts: { where: { deletedAt: null, isPublic: true } },
          },
        },
      },
      orderBy: { sellerFollowers: { _count: 'desc' } },
      take: 20,
    });

    return sellers.map((s) => ({ ...s, isFollowing: false }));
  }

  async getFeaturedSellers(userId?: number) {
    const following = userId
      ? await this.prisma.sellerFollow.findMany({
          where: { followerId: userId },
          select: { sellerId: true },
        })
      : [];
    const followingIds = new Set(following.map((f) => f.sellerId));

    const sellers = await this.prisma.user.findMany({
      where: { role: { name: 'SELLER' }, status: 'ACTIVE' },
      select: {
        id: true, shopName: true, name: true, avatar: true,
        shopSetting: { select: { logo: true, banner: true, description: true } },
        _count: {
          select: {
            sellerFollowers: true,
            createdProducts: { where: { deletedAt: null, isPublic: true } },
          },
        },
      },
      orderBy: [
        { sellerFollowers: { _count: 'desc' } },
        { createdProducts: { _count: 'desc' } },
      ],
      take: 8,
    });

    return sellers.map((s) => ({ ...s, isFollowing: followingIds.has(s.id) }));
  }
}
