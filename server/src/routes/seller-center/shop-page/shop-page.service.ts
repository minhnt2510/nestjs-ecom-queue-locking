import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';

export interface CollectionInput {
  name: string;
  productIds: number[];
  sortOrder?: number;
  isActive?: boolean;
}

const MAX_COLLECTIONS = 10;

/**
 * Trang shop (GĐ7.7): bộ sưu tập do shop tự sắp xếp + khối khuyến mãi đang chạy (voucher công khai,
 * giảm giá, flash sale, combo, chiến dịch sàn shop đang tham gia).
 */
@Injectable()
export class ShopPageService {
  constructor(private readonly prisma: PrismaService) {}

  // ---------- Seller ----------

  listCollections(shopId: number) {
    return this.prisma.shopCollection.findMany({
      where: { shopId },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
  }

  private async assertProducts(shopId: number, productIds: number[]) {
    const ids = [...new Set(productIds)];
    if (ids.length !== productIds.length)
      throw new BadRequestException('Sản phẩm trong bộ sưu tập bị lặp.');
    if (!ids.length) return ids;
    const owned = await this.prisma.product.count({
      where: { id: { in: ids }, createdById: shopId, deletedAt: null },
    });
    if (owned !== ids.length)
      throw new BadRequestException(
        'Có sản phẩm không thuộc shop hoặc đã bị xóa.',
      );
    return ids;
  }

  async createCollection(shopId: number, dto: CollectionInput) {
    if (
      (await this.prisma.shopCollection.count({ where: { shopId } })) >=
      MAX_COLLECTIONS
    ) {
      throw new BadRequestException(
        `Mỗi shop tối đa ${MAX_COLLECTIONS} bộ sưu tập.`,
      );
    }
    const productIds = await this.assertProducts(shopId, dto.productIds);
    return this.prisma.shopCollection.create({
      data: {
        shopId,
        name: dto.name.trim(),
        productIds,
        sortOrder: dto.sortOrder ?? 0,
        isActive: dto.isActive ?? true,
      },
    });
  }

  async updateCollection(
    shopId: number,
    id: number,
    dto: Partial<CollectionInput>,
  ) {
    const c = await this.prisma.shopCollection.findFirst({
      where: { id, shopId },
    });
    if (!c) throw new NotFoundException('Không tìm thấy bộ sưu tập.');
    const productIds = dto.productIds
      ? await this.assertProducts(shopId, dto.productIds)
      : undefined;
    return this.prisma.shopCollection.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(productIds ? { productIds } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
  }

  async removeCollection(shopId: number, id: number) {
    const res = await this.prisma.shopCollection.deleteMany({
      where: { id, shopId },
    });
    if (!res.count) throw new NotFoundException('Không tìm thấy bộ sưu tập.');
    return { deleted: true };
  }

  // ---------- Người mua ----------

  async page(shopId: number) {
    const now = new Date();
    const active = {
      createdById: shopId,
      deletedAt: null,
      isActive: true,
      AND: [
        { OR: [{ startAt: null }, { startAt: { lte: now } }] },
        { OR: [{ endAt: null }, { endAt: { gte: now } }] },
      ],
    };
    const [collections, promotions, campaigns] = await Promise.all([
      this.prisma.shopCollection.findMany({
        where: { shopId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.promotion.findMany({
        where: active,
        select: {
          id: true,
          name: true,
          type: true,
          code: true,
          audience: true,
          discountType: true,
          discountPercent: true,
          discountAmount: true,
          maxDiscount: true,
          minOrderValue: true,
          comboType: true,
          comboBuyQty: true,
          comboGetQty: true,
          comboPercent: true,
          comboPrice: true,
          endAt: true,
          campaignSlotId: true,
          _count: { select: { flashItems: true } },
        },
        orderBy: { endAt: 'asc' },
        take: 30,
      }),
      this.prisma.campaignRegistration.findMany({
        where: {
          sellerId: shopId,
          status: 'APPROVED',
          campaign: { status: { in: ['UPCOMING', 'RUNNING'] } },
        },
        select: {
          campaign: {
            select: {
              id: true,
              name: true,
              slug: true,
              startAt: true,
              endAt: true,
              status: true,
            },
          },
        },
        distinct: ['campaignId'],
      }),
    ]);

    const productIds = [...new Set(collections.flatMap((c) => c.productIds))];
    const products = productIds.length
      ? await this.prisma.product.findMany({
          where: {
            id: { in: productIds },
            deletedAt: null,
            isPublic: true,
            isDraft: false,
            moderationStatus: 'APPROVED',
          },
          select: {
            id: true,
            basePrice: true,
            translations: { select: { name: true }, take: 1 },
            skus: {
              select: { images: true, price: true },
              where: { deletedAt: null },
              take: 1,
            },
          },
        })
      : [];
    const byId = new Map(
      products.map((p) => {
        const imgs = Array.isArray(p.skus[0]?.images)
          ? (p.skus[0].images as string[])
          : [];
        return [
          p.id,
          {
            id: p.id,
            name: p.translations[0]?.name ?? `Sản phẩm #${p.id}`,
            price: p.skus[0]?.price ?? p.basePrice,
            image: imgs[0] ?? null,
          },
        ];
      }),
    );

    return {
      shopId,
      collections: collections
        .map((c) => ({
          id: c.id,
          name: c.name,
          products: c.productIds.map((id) => byId.get(id)).filter((p) => !!p),
        }))
        .filter((c) => c.products.length > 0),
      promotions: {
        // Voucher công khai cho mọi người mua (voucher theo nhóm khách không hiện công khai)
        vouchers: promotions
          .filter((p) => p.type === 'VOUCHER' && p.code && p.audience === 'ALL')
          .map((p) => ({
            id: p.id,
            name: p.name,
            code: p.code!,
            kind: p.discountType,
            percent: p.discountType === 'PERCENT' ? p.discountPercent : null,
            amount: p.discountType === 'AMOUNT' ? p.discountAmount : null,
            maxDiscount: p.maxDiscount,
            minOrderValue: p.minOrderValue,
            endAt: p.endAt,
          })),
        discounts: promotions
          .filter((p) => p.type === 'DISCOUNT')
          .map((p) => ({
            id: p.id,
            name: p.name,
            percent: p.discountPercent,
            endAt: p.endAt,
          })),
        flashSales: promotions
          .filter((p) => p.type === 'FLASH_SALE' && p._count.flashItems > 0)
          .map((p) => ({
            id: p.id,
            name: p.name,
            items: p._count.flashItems,
            endAt: p.endAt,
            fromCampaign: !!p.campaignSlotId,
          })),
        combos: promotions
          .filter((p) => p.type === 'COMBO')
          .map((p) => ({
            id: p.id,
            name: p.name,
            comboType: p.comboType,
            buyQty: p.comboBuyQty,
            getQty: p.comboGetQty,
            percent: p.comboPercent,
            price: p.comboPrice,
            endAt: p.endAt,
          })),
        campaigns: campaigns.map((c) => c.campaign),
      },
    };
  }
}
