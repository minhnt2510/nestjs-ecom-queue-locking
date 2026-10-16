import { Injectable } from '@nestjs/common';
import { Prisma, PromotionType } from '../../../generated/prisma/client.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';

const promotionInclude = {
  products: {
    include: {
      product: {
        include: { translations: { where: { deletedAt: null } } },
      },
    },
  },
  // GĐ2: SKU của flash sale (giá sale, suất, đã bán)
  flashItems: {
    include: { sku: { select: { id: true, value: true, price: true, stock: true, productId: true } } },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.PromotionInclude;

/** isActive + chưa soft delete + trong khung thời gian (nếu có) */
const activeWhere = (now: Date): Prisma.PromotionWhereInput => ({
  isActive: true,
  deletedAt: null,
  AND: [
    { OR: [{ startAt: null }, { startAt: { lte: now } }] },
    { OR: [{ endAt: null }, { endAt: { gte: now } }] },
  ],
});

@Injectable()
export class PromotionRepository extends BaseRepository {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma);
  }

  async findAll() {
    return this.prisma.promotion.findMany({
      where: { deletedAt: null },
      include: promotionInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findByOwner(userId: number) {
    return this.prisma.promotion.findMany({
      where: { createdById: userId, deletedAt: null },
      include: promotionInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: number) {
    return this.prisma.promotion.findFirst({
      where: { id, deletedAt: null },
      include: promotionInclude,
    });
  }

  async create(
    data: {
      name: string;
      type: PromotionType;
      discountPercent: number;
      code?: string | null;
      startAt?: Date | null;
      endAt?: Date | null;
      maxUses?: number | null;
      createdById: number;
    },
    productIds: number[],
  ) {
    return this.prisma.promotion.create({
      data: {
        ...data,
        products: {
          create: productIds.map((productId) => ({ productId })),
        },
      },
      include: promotionInclude,
    });
  }

  async update(id: number, data: Prisma.PromotionUpdateInput) {
    return this.prisma.promotion.update({
      where: { id },
      data,
      include: promotionInclude,
    });
  }

  async softDelete(id: number) {
    return this.prisma.promotion.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  }

  /** Khuyến mãi giảm giá theo sản phẩm đang hiệu lực của các shop trong đơn. */
  async findActiveByShop(
    client: Pick<Prisma.TransactionClient, 'promotion'>,
    shopIds: number[],
  ) {
    if (shopIds.length === 0) return [];
    return client.promotion.findMany({
      where: {
        ...activeWhere(new Date()),
        type: { in: ['DISCOUNT', 'FLASH_SALE'] },
        products: {
          some: { product: { createdById: { in: shopIds }, deletedAt: null } },
        },
      },
      include: {
        products: {
          select: { productId: true, product: { select: { createdById: true } } },
        },
      },
    });
  }

  /** Tìm voucher theo mã, dùng trong transaction tạo đơn. */
  async findByCode(tx: Prisma.TransactionClient, code: string) {
    return tx.promotion.findFirst({
      where: { code, type: 'VOUCHER', deletedAt: null },
      include: {
        products: {
          select: { product: { select: { createdById: true } } },
        },
      },
    });
  }
}
