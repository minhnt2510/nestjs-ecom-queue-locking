import { Injectable } from '@nestjs/common';
import { Prisma, PromotionType } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { legacyPromotionFields } from '../pricing/promotion-fields.js';

const promotionInclude = {
  // GĐ2: SKU của flash sale (giá sale, suất, đã bán)
  flashItems: {
    include: {
      sku: {
        select: {
          id: true,
          value: true,
          price: true,
          stock: true,
          productId: true,
        },
      },
    },
    orderBy: { id: 'asc' },
  },
} satisfies Prisma.PromotionInclude;

/** isActive + chưa soft delete + trong khung thời gian (nếu có) */
const activeWhere = (now: Date): Prisma.PromotionWhereInput => ({
  isActive: true,
  AND: [
    { OR: [{ startAt: null }, { startAt: { lte: now } }] },
    { OR: [{ endAt: null }, { endAt: { gte: now } }] },
  ],
});

@Injectable()
export class PromotionRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Gắn thông tin sản phẩm áp dụng (Promotion.productIds) theo dạng `{ productId, product }`
   * như API trước đây trả về.
   */
  private async withProducts<
    T extends {
      productIds: number[];
      type: string;
      discountType: string;
      discountValue: number;
      combo: Prisma.JsonValue | null;
    },
  >(promos: T[]) {
    const ids = [...new Set(promos.flatMap((p) => p.productIds))];
    const rows = ids.length
      ? await this.prisma.product.findMany({
          where: { id: { in: ids } },
          select: {
            id: true,
            name: true,
            isPublic: true,
            skus: { where: { deletedAt: null }, select: { price: true } },
          },
        })
      : [];
    // Giá hiển thị = giá SKU thấp nhất
    const byId = new Map(
      rows.map(({ skus, ...p }) => [
        p.id,
        {
          ...p,
          price: skus.length ? Math.min(...skus.map((k) => k.price)) : 0,
        },
      ]),
    );
    // API trả các trường rời (discountPercent, comboType...) thay cho cột lưu discountValue/combo.
    return promos.map(({ productIds, discountValue: _v, combo: _c, ...p }) => ({
      ...p,
      ...legacyPromotionFields({ ...p, discountValue: _v, combo: _c }),
      products: productIds.flatMap((productId) => {
        const product = byId.get(productId);
        return product ? [{ productId, product }] : [];
      }),
    }));
  }

  async findAll() {
    return this.withProducts(
      await this.prisma.promotion.findMany({
        include: promotionInclude,
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async findByOwner(userId: number) {
    return this.withProducts(
      await this.prisma.promotion.findMany({
        where: { sellerId: userId },
        include: promotionInclude,
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  async findById(id: number) {
    const promotion = await this.prisma.promotion.findFirst({
      where: { id },
      include: promotionInclude,
    });
    return promotion ? (await this.withProducts([promotion]))[0] : null;
  }

  async create(
    data: {
      name: string;
      type: PromotionType;
      discountValue: number;
      code?: string | null;
      startAt?: Date | null;
      endAt?: Date | null;
      maxUses?: number | null;
      sellerId: number;
    },
    productIds: number[],
  ) {
    return this.prisma.promotion.create({
      data: { ...data, productIds },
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
      data: { isActive: false },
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
        // Khuyến mãi do chính shop tạo cho sản phẩm của shop (kiểm khi tạo).
        sellerId: { in: shopIds },
        productIds: { isEmpty: false },
      },
    });
  }

  /** Tìm voucher theo mã, dùng trong transaction tạo đơn. */
  async findByCode(tx: Prisma.TransactionClient, code: string) {
    return tx.promotion.findFirst({
      where: { code, type: 'VOUCHER' },
    });
  }
}
