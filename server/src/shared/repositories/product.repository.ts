import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { generateSku } from '../utils/sku.util.js';
import { BaseRepository } from './base.repository.js';
import { getProductIncludes } from './product.includes.js';

export interface ProductSkuInput {
  value: string;
  price: number;
  stock: number;
  images: string[];
  optionRefs: { variantIndex: number; optionIndex: number }[];
}

export interface ProductTranslationInput {
  languageId: number;
  name: string;
  description: string;
}

export interface ProductVariantInput {
  name: string;
  options: { value: string }[];
}

export interface ProductCreateData {
  basePrice: number;
  virtualPrice: number;
  brandId: number;
  isPublic: boolean;
  ownerId: number;
  brandName: string;
  categoryName: string;
  translations: ProductTranslationInput[];
  categoryIds: number[];
  variants: ProductVariantInput[];
  skus: ProductSkuInput[];
}

export interface ProductUpdateData {
  basePrice?: number;
  virtualPrice?: number;
  brandId?: number;
  isPublic?: boolean;
  moderationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  updatedById: number;
  brandName?: string;
  categoryName?: string;
  translations?: ProductTranslationInput[];
  categoryIds?: number[];
  variants?: ProductVariantInput[];
  skus?: ProductSkuInput[];
}

export interface PublicProductFilters {
  brandId?: number;
  categoryIds?: number[];
  sellerId?: number;
  minPrice?: number;
  maxPrice?: number;
  keyword?: string;
  sortBy?: 'price' | 'createdAt';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  isFlashSale?: boolean;
}

@Injectable()
export class ProductRepository extends BaseRepository {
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
    } = filters;

    const where: Prisma.ProductWhereInput = {
      deletedAt: null,
      isPublic: true,
      moderationStatus: 'APPROVED',
      brandId: brandId ?? undefined,
      createdById: sellerId ?? undefined,
      virtualPrice: {
        gte: minPrice ?? undefined,
        lte: maxPrice ?? undefined,
      },
      categories: categoryIds?.length
        ? { some: { categoryId: { in: categoryIds } } }
        : undefined,
      translations: keyword
        ? {
            some: {
              name: { contains: keyword, mode: 'insensitive' },
              deletedAt: null,
            },
          }
        : undefined,
      ...(filters.isFlashSale
        ? {
            promotions: {
              some: {
                promotion: {
                  type: 'FLASH_SALE',
                  isActive: true,
                  startAt: { lte: new Date() },
                  endAt: { gte: new Date() },
                  deletedAt: null,
                },
              },
            },
          }
        : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: getProductIncludes(),
        orderBy:
          sortBy === 'price'
            ? { virtualPrice: order }
            : { createdAt: order },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return { data: await this.attachReviewSummary(data), total, page, limit };
  }

  async findById(id: number) {
    const product = await this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: getProductIncludes(),
    });
    if (!product) return null;
    return (await this.attachReviewSummary([product]))[0];
  }

  async findAll() {
    return this.prisma.product.findMany({
      where: { deletedAt: null },
      include: getProductIncludes(),
      orderBy: { id: 'desc' },
    });
  }

  async findAllByOwner(ownerId: number) {
    return this.prisma.product.findMany({
      where: { createdById: ownerId, deletedAt: null },
      include: getProductIncludes(),
      orderBy: { id: 'desc' },
    });
  }

  async findOneByOwner(id: number, ownerId: number) {
    return this.prisma.product.findFirst({
      where: { id, createdById: ownerId, deletedAt: null },
      include: getProductIncludes(),
    });
  }

  async create(data: ProductCreateData) {
    return this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          basePrice: data.basePrice,
          virtualPrice: data.virtualPrice,
          sku: `PENDING-${crypto.randomUUID()}`,
          isPublic: data.isPublic,
          brand: { connect: { id: data.brandId } },
          createdBy: { connect: { id: data.ownerId } },
          translations: {
            create: data.translations.map((t) => ({
              name: t.name,
              description: t.description,
              language: { connect: { id: t.languageId } },
              createdBy: { connect: { id: data.ownerId } },
            })),
          },
          categories: {
            create: data.categoryIds.map((categoryId) => ({
              category: { connect: { id: categoryId } },
            })),
          },
        },
      });

      const optionIdsByVariant = await this.createVariants(
        tx,
        product.id,
        data.variants,
        data.ownerId,
      );

      await this.createSkus(
        tx,
        product.id,
        optionIdsByVariant,
        data.skus,
        data.ownerId,
      );

      const sku = generateSku(data.brandName, data.categoryName, product.id);
      await tx.product.update({ where: { id: product.id }, data: { sku } });

      return this.findByIdWithTx(tx, product.id);
    });
  }

  async update(id: number, data: ProductUpdateData) {
    return this.prisma.$transaction(async (tx) => {
      if (data.variants !== undefined) {
        await tx.skusVariantOption.deleteMany({
          where: { sku: { productId: id } },
        });
        await tx.sKU.deleteMany({ where: { productId: id } });
        await tx.variantOption.deleteMany({
          where: { variant: { productId: id } },
        });
        await tx.variant.deleteMany({ where: { productId: id } });
      }
      if (data.categoryIds !== undefined) {
        await tx.productsCategory.deleteMany({ where: { productId: id } });
      }
      if (data.translations !== undefined) {
        await tx.productTranslation.deleteMany({ where: { productId: id } });
      }

      await tx.product.update({
        where: { id },
        data: {
          basePrice: data.basePrice,
          virtualPrice: data.virtualPrice,
          isPublic: data.isPublic,
          moderationStatus: data.moderationStatus,
          brand: data.brandId ? { connect: { id: data.brandId } } : undefined,
          updatedBy: { connect: { id: data.updatedById } },
          translations:
            data.translations !== undefined
              ? {
                  create: data.translations.map((t) => ({
                    name: t.name,
                    description: t.description,
                    language: { connect: { id: t.languageId } },
                    createdBy: { connect: { id: data.updatedById } },
                  })),
                }
              : undefined,
          categories:
            data.categoryIds !== undefined
              ? {
                  create: data.categoryIds.map((categoryId) => ({
                    category: { connect: { id: categoryId } },
                  })),
                }
              : undefined,
        },
      });

      if (data.variants !== undefined) {
        const optionIdsByVariant = await this.createVariants(
          tx,
          id,
          data.variants,
          data.updatedById,
        );

        if (data.skus !== undefined) {
          await this.createSkus(
            tx,
            id,
            optionIdsByVariant,
            data.skus,
            data.updatedById,
          );
        }
      }

      if (data.brandName && data.categoryName) {
        const sku = generateSku(data.brandName, data.categoryName, id);
        await tx.product.update({ where: { id }, data: { sku } });
      }

      return this.findByIdWithTx(tx, id);
    });
  }

  async softDelete(id: number, updatedById: number) {
    return this.prisma.product.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        updatedBy: { connect: { id: updatedById } },
      },
    });
  }

  async findTranslations(productId: number) {
    return this.prisma.productTranslation.findMany({
      where: { productId },
      include: { language: true },
    });
  }

  async upsertTranslation(
    productId: number,
    languageId: number,
    data: { name: string; description: string },
    updatedById: number,
  ) {
    const existing = await this.prisma.productTranslation.findFirst({
      where: { productId, languageId },
    });

    if (existing) {
      return this.prisma.productTranslation.update({
        where: { id: existing.id },
        data: { ...data, updatedById },
      });
    }

    return this.prisma.productTranslation.create({
      data: {
        ...data,
        productId,
        languageId,
        createdById: updatedById,
      },
    });
  }

  private async createVariants(
    tx: Prisma.TransactionClient,
    productId: number,
    variants: ProductVariantInput[],
    ownerId: number,
  ): Promise<number[][]> {
    const optionIdsByVariant: number[][] = [];

    for (const variant of variants) {
      const created = await tx.variant.create({
        data: {
          name: variant.name,
          product: { connect: { id: productId } },
          createdBy: { connect: { id: ownerId } },
        },
      });

      const optionIds: number[] = [];
      for (const option of variant.options) {
        const createdOption = await tx.variantOption.create({
          data: {
            value: option.value,
            variant: { connect: { id: created.id } },
            createdBy: { connect: { id: ownerId } },
          },
        });
        optionIds.push(createdOption.id);
      }

      optionIdsByVariant.push(optionIds);
    }

    return optionIdsByVariant;
  }

  private async createSkus(
    tx: Prisma.TransactionClient,
    productId: number,
    variantOptionIds: number[][],
    skus: ProductSkuInput[],
    ownerId: number,
  ) {
    if (skus.length === 0) return;

    await tx.sKU.createMany({
      data: skus.map((s) => ({
        value: s.value,
        price: s.price,
        stock: s.stock,
        images: s.images as Prisma.InputJsonValue,
        productId,
        createdById: ownerId,
      })),
    });

    const createdSkus = await tx.sKU.findMany({
      where: { productId },
      orderBy: { id: 'asc' },
    });

    const joinData: Prisma.SkusVariantOptionCreateManyInput[] = [];
    createdSkus.forEach((sku, skuIndex) => {
      for (const ref of skus[skuIndex].optionRefs) {
        const optionId = variantOptionIds[ref.variantIndex]?.[ref.optionIndex];
        if (optionId !== undefined) {
          joinData.push({ skuId: sku.id, variantOptionId: optionId });
        }
      }
    });

    if (joinData.length > 0) {
      await tx.skusVariantOption.createMany({ data: joinData });
    }
  }

  private async findByIdWithTx(tx: Prisma.TransactionClient, id: number) {
    return tx.product.findFirst({
      where: { id, deletedAt: null },
      include: getProductIncludes(),
    });
  }

  /** Gắn điểm đánh giá trung bình + số lượng cho từng sản phẩm (2 query, không N+1). */
  private async attachReviewSummary<T extends { id: number }>(
    rows: T[],
  ): Promise<Array<T & { reviewSummary: { average: number; count: number } }>> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const groups = await this.prisma.review.groupBy({
      by: ['productId'],
      where: { productId: { in: ids } },
      _avg: { rating: true },
      _count: { _all: true },
    });
    const map = new Map(
      groups.map((g) => [
        g.productId,
        { average: g._avg.rating ?? 0, count: g._count._all },
      ]),
    );
    return rows.map((row) => ({
      ...row,
      reviewSummary: map.get(row.id) ?? { average: 0, count: 0 },
    }));
  }
}
