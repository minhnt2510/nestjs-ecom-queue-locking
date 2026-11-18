import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { getProductIncludes, hydrateProducts } from './product.includes.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { soldByProduct } from '../../common/utils/sold-count.js';
import { keywordTerms } from '../../common/utils/search-terms.js';
import { PublicProductFilters } from './product.types.js';

/** Đọc sản phẩm: danh sách công khai có lọc/sắp xếp, chi tiết, danh sách quản lý, kèm điểm đánh giá. */
@Injectable()
export class ProductReadRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAllPublic(filters: PublicProductFilters) {
    const {
      brandId,
      categoryIds,
      sellerId,
      minPrice,
      maxPrice,
      keyword,
      sortBy,
      order,
      page = 1,
      limit = 12,
      minRating,
    } = filters;

    // UC06: lọc theo sao — gom điểm trung bình theo sản phẩm rồi lấy những sản phẩm đạt ngưỡng.
    let ratedIds: number[] | undefined;
    if (minRating) {
      const rated = await this.prisma.review.groupBy({
        by: ['productId'],
        having: { rating: { _avg: { gte: minRating } } },
      });
      ratedIds = rated.map((r) => r.productId);
    }

    // Flash sale đang chạy: sản phẩm áp dụng nằm ở Promotion.productIds.
    let flashIds: number[] | undefined;
    if (filters.isFlashSale) {
      const now = new Date();
      const promos = await this.prisma.promotion.findMany({
        where: {
          type: 'FLASH_SALE',
          isActive: true,
          startAt: { lte: now },
          endAt: { gte: now },
        },
        select: { productIds: true },
      });
      flashIds = [...new Set(promos.flatMap((p) => p.productIds))];
    }
    // Giá sản phẩm = giá SKU thấp nhất đang bán (không còn cột giá riêng trên Product).
    const byPrice =
      minPrice != null || maxPrice != null || sortBy === 'price'
        ? await minSkuPrices(this.prisma, minPrice, maxPrice)
        : undefined;
    const sets = [ratedIds, flashIds, byPrice && [...byPrice.keys()]].filter(
      (x): x is number[] => !!x,
    );
    const idFilter = sets.length
      ? sets.reduce((a, b) => a.filter((id) => b.includes(id)))
      : undefined;

    // Từ khóa khớp tên danh mục: tìm trước id danh mục cho từng từ.
    const terms = keywordTerms(keyword);
    const categoryHits = await Promise.all(
      terms.map(async (term) =>
        (
          await this.prisma.category.findMany({
            where: { name: { contains: term, mode: 'insensitive' } },
            select: { id: true },
          })
        ).map((c) => c.id),
      ),
    );

    const where: Prisma.ProductWhereInput = {
      id: idFilter ? { in: idFilter } : undefined,
      deletedAt: null,
      isPublic: true,
      moderationStatus: 'APPROVED',
      brandId: brandId ?? undefined,
      sellerId: sellerId ?? undefined,
      categoryIds: categoryIds?.length ? { hasSome: categoryIds } : undefined,
      // Từ khóa: mỗi từ phải có trong tên sản phẩm, tên danh mục hoặc tên thương hiệu
      // ("tai nghe sony" khớp Sony WH-1000XM6 thuộc danh mục Tai nghe). Thuộc tính lọc thêm như cũ.
      ...(keyword || filters.attributes?.length
        ? {
            AND: [
              ...terms.map((term, i): Prisma.ProductWhereInput => ({
                OR: [
                  { name: { contains: term, mode: 'insensitive' } },
                  { categoryIds: { hasSome: categoryHits[i] } },
                  { brand: { name: { contains: term, mode: 'insensitive' } } },
                ],
              })),
              ...(filters.attributes ?? []),
            ],
          }
        : {}),
    };

    let data;
    let total: number;
    if (sortBy === 'price' && byPrice) {
      // Sắp theo giá: lấy id khớp điều kiện, sắp theo giá SKU thấp nhất rồi cắt trang.
      const ids = (
        await this.prisma.product.findMany({ where, select: { id: true } })
      ).map((p) => p.id);
      const dir = order === 'desc' ? -1 : 1;
      ids.sort((a, b) => dir * ((byPrice.get(a) ?? 0) - (byPrice.get(b) ?? 0)));
      total = ids.length;
      const pageIds = ids.slice((page - 1) * limit, page * limit);
      const rows = await this.prisma.product.findMany({
        where: { id: { in: pageIds } },
        include: getProductIncludes(),
      });
      data = pageIds.flatMap((id) => rows.filter((r) => r.id === id));
    } else {
      [data, total] = await Promise.all([
        this.prisma.product.findMany({
          where,
          include: getProductIncludes(),
          orderBy: { createdAt: order },
          skip: (page - 1) * limit,
          take: limit,
        }),
        this.prisma.product.count({ where }),
      ]);
    }

    return {
      data: await this.attachReviewSummary(
        await hydrateProducts(this.prisma, data),
      ),
      total,
      page,
      limit,
    };
  }

  /** Gắn điểm đánh giá trung bình + số lượng cho từng sản phẩm (2 query, không N+1). */
  private async attachReviewSummary<T extends { id: number }>(
    rows: T[],
  ): Promise<
    Array<
      T & {
        reviewSummary: { average: number; count: number };
        soldCount: number;
      }
    >
  > {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const [groups, sold] = await Promise.all([
      this.prisma.review.groupBy({
        by: ['productId'],
        where: { productId: { in: ids } },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      soldByProduct(this.prisma, ids),
    ]);
    const map = new Map(
      groups.map((g) => [
        g.productId,
        { average: g._avg.rating ?? 0, count: g._count._all },
      ]),
    );
    return rows.map((row) => ({
      ...row,
      reviewSummary: map.get(row.id) ?? { average: 0, count: 0 },
      soldCount: sold.get(row.id) ?? 0,
    }));
  }

  async findById(id: number) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: getProductIncludes(),
    });
    if (!product) return null;
    return (
      await this.attachReviewSummary(
        await hydrateProducts(this.prisma, [product]),
      )
    )[0];
  }

  async findAll() {
    return hydrateProducts(
      this.prisma,
      await this.prisma.product.findMany({
        where: { deletedAt: null },
        include: getProductIncludes(),
        orderBy: { id: 'desc' },
      }),
    );
  }

  async findAllByOwner(ownerId: number) {
    return hydrateProducts(
      this.prisma,
      await this.prisma.product.findMany({
        where: { sellerId: ownerId, deletedAt: null },
        include: getProductIncludes(),
        orderBy: { id: 'desc' },
      }),
    );
  }

  async findOneByOwner(id: number, ownerId: number) {
    const product = await this.prisma.product.findFirst({
      where: { id, sellerId: ownerId, deletedAt: null },
      include: getProductIncludes(),
    });
    return product ? (await hydrateProducts(this.prisma, [product]))[0] : null;
  }
}

/** Giá SKU thấp nhất (đang bán) của từng sản phẩm, lọc trong khoảng giá nếu có. */
async function minSkuPrices(
  prisma: PrismaService,
  minPrice?: number,
  maxPrice?: number,
): Promise<Map<number, number>> {
  const rows = await prisma.sKU.groupBy({
    by: ['productId'],
    where: { deletedAt: null },
    _min: { price: true },
    having: {
      price: {
        _min: {
          ...(minPrice != null ? { gte: minPrice } : {}),
          ...(maxPrice != null ? { lte: maxPrice } : {}),
        },
      },
    },
  });
  return new Map(rows.map((r) => [r.productId, r._min.price ?? 0]));
}
