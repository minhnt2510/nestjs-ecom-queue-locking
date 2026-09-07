import { Injectable } from '@nestjs/common';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';
import { getProductIncludes } from './product.includes.js';

@Injectable()
export class WishlistRepository extends BaseRepository {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma);
  }

  async findAllByUser(userId: number) {
    return this.prisma.wishlistItem.findMany({
      where: { userId },
      include: { product: { include: getProductIncludes() } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: number, productId: number) {
    return this.prisma.wishlistItem.findUnique({
      where: { userId_productId: { userId, productId } },
      include: { product: { include: getProductIncludes() } },
    });
  }

  async add(userId: number, productId: number) {
    return this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId },
      update: {},
      include: { product: { include: getProductIncludes() } },
    });
  }

  async remove(userId: number, productId: number) {
    return this.prisma.wishlistItem.deleteMany({
      where: { userId, productId },
    });
  }
}
