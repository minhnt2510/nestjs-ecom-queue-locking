import { Injectable } from '@nestjs/common';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';
import { productIncludes } from './product.includes.js';

@Injectable()
export class WishlistRepository extends BaseRepository {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma);
  }

  async findAllByUser(userId: number) {
    return this.prisma.wishlistItem.findMany({
      where: { userId },
      include: { product: { include: productIncludes } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(userId: number, productId: number) {
    return this.prisma.wishlistItem.findUnique({
      where: { userId_productId: { userId, productId } },
      include: { product: { include: productIncludes } },
    });
  }

  async add(userId: number, productId: number) {
    return this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId },
      update: {},
      include: { product: { include: productIncludes } },
    });
  }

  async remove(userId: number, productId: number) {
    return this.prisma.wishlistItem.deleteMany({
      where: { userId, productId },
    });
  }
}
