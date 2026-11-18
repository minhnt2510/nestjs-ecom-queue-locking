import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { ROLES } from '../../common/constants/role.constants.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

const reviewInclude = {
  user: { select: { id: true, name: true, avatar: true } },
} satisfies Prisma.ReviewInclude;

@Injectable()
export class ReviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByProduct(productId: number, page: number, limit: number) {
    const where: Prisma.ReviewWhereInput = { productId };
    const [rows, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        include: reviewInclude,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.review.count({ where }),
    ]);
    return { rows, total };
  }

  /** Tổng hợp điểm trung bình + phân bố số sao theo điều kiện (sản phẩm / seller). */
  async summary(where: Prisma.ReviewWhereInput) {
    const [avg, groups] = await Promise.all([
      this.prisma.review.aggregate({
        where,
        _avg: { rating: true },
        _count: { _all: true },
      }),
      this.prisma.review.groupBy({
        by: ['rating'],
        where,
        _count: { _all: true },
      }),
    ]);

    const distribution: Record<number, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    for (const g of groups) {
      distribution[g.rating] = g._count._all;
    }

    return {
      average: avg._avg.rating ?? 0,
      count: avg._count._all,
      distribution,
    };
  }

  async findByUser(userId: number) {
    return this.prisma.review.findMany({
      where: { userId },
      include: {
        user: { select: { id: true, name: true, avatar: true } },
        product: {
          include: {
            skus: {
              orderBy: { id: 'asc' },
              where: { deletedAt: null },
              select: { id: true, image: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: number) {
    return this.prisma.review.findFirst({
      where: { id },
      include: reviewInclude,
    });
  }

  async findOneByUserAndProduct(userId: number, productId: number) {
    return this.prisma.review.findFirst({ where: { userId, productId } });
  }

  async create(
    productId: number,
    userId: number,
    rating: number,
    content: string,
    images: string[] = [],
  ) {
    return this.prisma.review.create({
      data: { productId, userId, rating, content, images },
      include: reviewInclude,
    });
  }

  async remove(id: number) {
    return this.prisma.review.delete({ where: { id } });
  }

  /** Đánh giá theo góc nhìn quản lý: seller thấy review sản phẩm của mình, ADMIN thấy tất cả. */
  async findBySellerProducts(
    userId: number,
    roleName: string,
    page: number,
    limit: number,
  ) {
    const where: Prisma.ReviewWhereInput =
      roleName === ROLES.ADMIN ? {} : { product: { sellerId: userId } };
    const [rows, total] = await Promise.all([
      this.prisma.review.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, avatar: true } },
          product: {
            select: {
              id: true,
              name: true,
              skus: {
                orderBy: { id: 'asc' },
                where: { deletedAt: null },
                take: 1,
                select: { image: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.review.count({ where }),
    ]);
    return { rows, total };
  }

  /** Chủ shop của sản phẩm — kiểm tra quyền trả lời đánh giá. */
  async findProductOwner(productId: number) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { sellerId: true },
    });
    return product?.sellerId ?? null;
  }

  async reply(id: number, content: string) {
    return this.prisma.review.update({
      where: { id },
      data: { reply: content },
      include: reviewInclude,
    });
  }

  /** Đếm số đơn ĐÃ GIAO chứa sản phẩm — dùng kiểm tra "đã mua hàng thật". */
  async countDeliveredOrdersWithProduct(userId: number, productId: number) {
    const skuIds = await this.prisma.sKU.findMany({
      where: { productId, deletedAt: null },
      select: { id: true },
    });
    if (skuIds.length === 0) return 0;
    return this.prisma.order.count({
      where: {
        userId,
        status: 'DELIVERED',
        items: { some: { skuId: { in: skuIds.map((s) => s.id) } } },
      },
    });
  }
}
