import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';

const reviewInclude = {
  user: { select: { id: true, name: true, avatar: true } },
} satisfies Prisma.ReviewInclude;

@Injectable()
export class ReviewRepository extends BaseRepository {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma);
  }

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

  /** Tổng hợp điểm trung bình + phân bố số sao của một sản phẩm. */
  async summary(productId: number) {
    const [avg, groups] = await Promise.all([
      this.prisma.review.aggregate({
        where: { productId },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      this.prisma.review.groupBy({
        by: ['rating'],
        where: { productId },
        _count: { _all: true },
      }),
    ]);

    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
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
            translations: {
              where: { deletedAt: null },
              include: { language: true },
            },
            skus: { where: { deletedAt: null }, select: { id: true, images: true } },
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

  async create(productId: number, userId: number, rating: number, content: string) {
    return this.prisma.review.create({
      data: { productId, userId, rating, content },
      include: reviewInclude,
    });
  }

  async remove(id: number) {
    return this.prisma.review.delete({ where: { id } });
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
        deletedAt: null,
        status: 'DELIVERED',
        snapshots: { some: { skuId: { in: skuIds.map((s) => s.id) } } },
      },
    });
  }
}
