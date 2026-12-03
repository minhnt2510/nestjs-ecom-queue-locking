import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';

/** Theo dõi shop: theo dõi/bỏ theo dõi, danh sách đang theo dõi, khám phá và shop nổi bật. */
@Injectable()
export class SellerFollowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async follow(sellerId: number, user: AuthUser) {
    const seller = await this.prisma.user.findFirst({
      where: { id: sellerId, role: 'SELLER', status: 'ACTIVE' },
      select: { id: true, shop: { select: { name: true } }, name: true },
    });
    if (!seller) throw new NotFoundException('Seller không tồn tại');
    if (seller.id === user.sub)
      throw new ForbiddenException('Không thể tự follow chính mình');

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
      message: `Một khách hàng vừa theo dõi ${seller.shop?.name ?? seller.name}`,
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
            id: true,
            name: true,
            avatar: true,
            shop: {
              select: {
                name: true,
                logo: true,
                banner: true,
                description: true,
              },
            },
            _count: {
              select: {
                followers: true,
                products: { where: { deletedAt: null, isPublic: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return follows.map((f) => ({ ...f.seller, isFollowing: true }));
  }

  /**
   * Danh sách gian hàng cho trang Gian Hàng: mọi người bán đang hoạt động, kể cả shop đã theo dõi
   * (đánh dấu isFollowing để hiện đúng nút Theo dõi / Đang theo dõi).
   */
  async exploreSellers(userId?: number, keyword?: string) {
    const following = userId
      ? await this.prisma.sellerFollow.findMany({
          where: { followerId: userId },
          select: { sellerId: true },
        })
      : [];
    const followingIds = new Set(following.map((f) => f.sellerId));

    const where: Prisma.UserWhereInput = { role: 'SELLER', status: 'ACTIVE' };
    if (keyword?.trim()) {
      where.shop = { name: { contains: keyword.trim(), mode: 'insensitive' } };
    }

    const sellers = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        avatar: true,
        shop: {
          select: { name: true, logo: true, banner: true, description: true },
        },
        _count: {
          select: {
            followers: true,
            products: { where: { deletedAt: null, isPublic: true } },
          },
        },
      },
      orderBy: { followers: { _count: 'desc' } },
      take: 100,
    });

    return sellers.map((s) => ({ ...s, isFollowing: followingIds.has(s.id) }));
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
      where: { role: 'SELLER', status: 'ACTIVE' },
      select: {
        id: true,
        name: true,
        avatar: true,
        shop: {
          select: { name: true, logo: true, banner: true, description: true },
        },
        _count: {
          select: {
            followers: true,
            products: { where: { deletedAt: null, isPublic: true } },
          },
        },
      },
      orderBy: [
        { followers: { _count: 'desc' } },
        { products: { _count: 'desc' } },
      ],
      take: 8,
    });

    return sellers.map((s) => ({ ...s, isFollowing: followingIds.has(s.id) }));
  }
}
