import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';

/** Theo dõi shop: theo dõi/bỏ theo dõi, danh sách đang theo dõi, khám phá và shop nổi bật. */
@Injectable()
export class SellerFollowService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationService: NotificationService,
  ) {}

  async follow(sellerId: number, user: AuthUser) {
    const seller = await this.prisma.user.findFirst({
      where: { id: sellerId, role: { name: 'SELLER' }, status: 'ACTIVE' },
      select: { id: true, shopName: true, name: true },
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
            id: true,
            shopName: true,
            name: true,
            avatar: true,
            shopSetting: {
              select: { logo: true, banner: true, description: true },
            },
            _count: {
              select: {
                sellerFollowers: true,
                createdProducts: { where: { deletedAt: null, isPublic: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    return follows.map((f) => ({ ...f.seller, isFollowing: true }));
  }

  async exploreSellers(userId?: number, keyword?: string) {
    const following = userId
      ? await this.prisma.sellerFollow.findMany({
          where: { followerId: userId },
          select: { sellerId: true },
        })
      : [];
    const followingIds = following.map((f) => f.sellerId);
    const excludeIds = userId ? [...followingIds, userId] : followingIds;

    const where: any = {
      role: { name: 'SELLER' },
      status: 'ACTIVE',
      ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
    };

    if (keyword?.trim()) {
      where.shopName = { contains: keyword.trim(), mode: 'insensitive' };
    }

    const sellers = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        shopName: true,
        name: true,
        avatar: true,
        shopSetting: {
          select: { logo: true, banner: true, description: true },
        },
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
        id: true,
        shopName: true,
        name: true,
        avatar: true,
        shopSetting: {
          select: { logo: true, banner: true, description: true },
        },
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
