import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { generateSku } from '../utils/sku.util.js';
import { BaseRepository } from './base.repository.js';
import { getProductIncludes } from './product.includes.js';
import { InventoryService } from '../inventory/inventory.service.js';
import { PrismaService } from '../services/prisma.service.js';
import { syncProductDisplayPrice } from '../utils/product-price.js';
import { soldByProduct } from '../utils/sold-count.js';
import { keywordTerms } from '../utils/search-terms.js';

export interface ProductSkuInput {
  id?: number;
  expectedStock?: number;
  value: string;
  price: number;
  stock: number;
  images: string[];
  optionRefs: { variantIndex: number; optionIndex: number }[];
  // GĐ1.11: thông tin vận hành của SKU
  sellerSku?: string | null;
  barcode?: string | null;
  weightGram?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  lowStockThreshold?: number | null;
}

/** Các cột vận hành của SKU lấy từ input (undefined = không đổi). */
function skuOpsFields(input: ProductSkuInput) {
  return {
    sellerSku:
      input.sellerSku === undefined
        ? undefined
        : input.sellerSku?.trim() || null,
    barcode:
      input.barcode === undefined ? undefined : input.barcode?.trim() || null,
    weightGram: input.weightGram,
    lengthCm: input.lengthCm,
    widthCm: input.widthCm,
    heightCm: input.heightCm,
    lowStockThreshold: input.lowStockThreshold,
  };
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
  isDraft?: boolean;
  publishAt?: Date | null;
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
  /** GĐ5.6 */
  isDraft?: boolean;
  publishAt?: Date | null;
  bumpContentVersion?: boolean;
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
  /** UC06: điểm đánh giá trung bình tối thiểu (1–5) */
  minRating?: number;
  sortBy?: 'price' | 'createdAt';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  isFlashSale?: boolean;
  /** GĐ5.5: điều kiện thuộc tính đã chuẩn hóa */
  attributes?: Prisma.ProductAttributeValueWhereInput[];
}

@Injectable()
export class ProductRepository extends BaseRepository {
  constructor(
    protected readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {
    super(prisma);
  }

  /** Mã SKU của seller không trùng trong cùng shop (GĐ1.11). */
  private async assertSellerSkusUnique(
    tx: Prisma.TransactionClient,
    productId: number,
    inputs: ProductSkuInput[],
  ) {
    const codes = inputs
      .map((i) => i.sellerSku?.trim())
      .filter((c): c is string => !!c);
    if (codes.length === 0) return;
    if (new Set(codes).size !== codes.length) {
      throw new BadRequestException('Mã SKU bị trùng trong cùng sản phẩm.');
    }
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { createdById: true },
    });
    const clash = await tx.sKU.findFirst({
      where: {
        sellerSku: { in: codes },
        deletedAt: null,
        productId: { not: productId },
        product: { createdById: product?.createdById ?? -1, deletedAt: null },
      },
      select: { sellerSku: true },
    });
    if (clash)
      throw new ConflictException(
        `Mã SKU "${clash.sellerSku}" đã dùng cho sản phẩm khác của shop.`,
      );
  }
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

    const where: Prisma.ProductWhereInput = {
      id: ratedIds ? { in: ratedIds } : undefined,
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
      // Từ khóa: mỗi từ phải có trong tên sản phẩm, tên danh mục hoặc tên thương hiệu
      // ("tai nghe sony" khớp Sony WH-1000XM6 thuộc danh mục Tai nghe). Thuộc tính lọc thêm như cũ.
      ...(keyword || filters.attributes?.length
        ? {
            AND: [
              ...keywordTerms(keyword).map(
                (term): Prisma.ProductWhereInput => ({
                  OR: [
                    {
                      translations: {
                        some: {
                          name: { contains: term, mode: 'insensitive' },
                          deletedAt: null,
                        },
                      },
                    },
                    {
                      categories: {
                        some: {
                          category: {
                            translations: {
                              some: {
                                name: { contains: term, mode: 'insensitive' },
                                deletedAt: null,
                              },
                            },
                          },
                        },
                      },
                    },
                    {
                      brand: {
                        translations: {
                          some: {
                            name: { contains: term, mode: 'insensitive' },
                            deletedAt: null,
                          },
                        },
                      },
                    },
                  ],
                }),
              ),
              ...(filters.attributes ?? []).map((cond) => ({
                attributeValues: { some: cond },
              })),
            ],
          }
        : {}),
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
          sortBy === 'price' ? { virtualPrice: order } : { createdAt: order },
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
          isDraft: data.isDraft ?? false,
          publishAt: data.publishAt ?? null,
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
      await syncProductDisplayPrice(tx, [product.id]);

      return this.findByIdWithTx(tx, product.id);
    });
  }

  /**
   * A2.5: đổi trạng thái kiểm duyệt có điều kiện đúng phiên bản nội dung (không đụng giá/tồn/nội dung).
   * Trả true nếu đã đổi; false nếu phiên bản đã khác hoặc trạng thái đã là `status`.
   */
  async moderate(
    id: number,
    contentVersion: number,
    status: 'PENDING' | 'APPROVED' | 'REJECTED',
  ) {
    const res = await this.prisma.product.updateMany({
      where: {
        id,
        deletedAt: null,
        contentVersion,
        moderationStatus: { not: status },
      },
      data: { moderationStatus: status },
    });
    return res.count === 1;
  }

  async update(id: number, data: ProductUpdateData) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize catalog edits. Never delete SKUs referenced by orders or payments.
      await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${id} FOR UPDATE`;
      if (data.categoryIds !== undefined) {
        await tx.productsCategory.deleteMany({ where: { productId: id } });
      }
      if (data.translations !== undefined) {
        for (const translation of data.translations) {
          const current = await tx.productTranslation.findFirst({
            where: { productId: id, languageId: translation.languageId },
          });
          if (current) {
            await tx.productTranslation.update({
              where: { id: current.id },
              data: {
                ...translation,
                deletedAt: null,
                updatedById: data.updatedById,
              },
            });
          } else {
            await tx.productTranslation.create({
              data: {
                ...translation,
                productId: id,
                createdById: data.updatedById,
              },
            });
          }
        }
      }

      await tx.product.update({
        where: { id },
        data: {
          basePrice: data.basePrice,
          virtualPrice: data.virtualPrice,
          isPublic: data.isPublic,
          moderationStatus: data.moderationStatus,
          isDraft: data.isDraft,
          publishAt: data.publishAt,
          contentVersion: data.bumpContentVersion
            ? { increment: 1 }
            : undefined,
          brand: data.brandId ? { connect: { id: data.brandId } } : undefined,
          updatedBy: { connect: { id: data.updatedById } },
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
        await this.updateSkus(
          tx,
          id,
          data.variants,
          data.skus ?? [],
          data.updatedById,
        );
      }
      await syncProductDisplayPrice(tx, [id]);

      return this.findByIdWithTx(tx, id);
    });
  }

  /** GĐ5.6: nội dung hiện tại (mọi ngôn ngữ) để so khi seller sửa. */
  async contentSnapshot(id: number) {
    const p = await this.prisma.product.findUniqueOrThrow({
      where: { id },
      select: {
        isDraft: true,
        translations: {
          where: { deletedAt: null },
          select: { languageId: true, name: true, description: true },
        },
        categories: { select: { categoryId: true } },
        skus: {
          where: { deletedAt: null },
          orderBy: { id: 'asc' },
          select: { images: true },
        },
      },
    });
    return {
      isDraft: p.isDraft,
      translations: p.translations,
      categoryIds: p.categories.map((c) => c.categoryId),
      skuImages: p.skus.map((s) =>
        Array.isArray(s.images)
          ? (s.images as unknown[]).filter(
              (x): x is string => typeof x === 'string',
            )
          : [],
      ),
    };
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

  private async updateSkus(
    tx: Prisma.TransactionClient,
    productId: number,
    variants: ProductVariantInput[],
    inputs: ProductSkuInput[],
    ownerId: number,
  ) {
    if (!inputs.length)
      throw new BadRequestException('Sản phẩm cần ít nhất một SKU.');
    const existing = await tx.sKU.findMany({
      where: { productId, deletedAt: null },
    });
    const retained = new Set<number>();
    const combinations = new Set<string>();
    const resolved = inputs.map((input) => {
      const refs = [...input.optionRefs].sort(
        (a, b) => a.variantIndex - b.variantIndex,
      );
      if (
        refs.length !== variants.length ||
        refs.some(
          (ref, index) =>
            ref.variantIndex !== index ||
            !variants[index]?.options[ref.optionIndex],
        )
      ) {
        throw new BadRequestException(
          'Lựa chọn phân loại của SKU không hợp lệ.',
        );
      }
      const combination = JSON.stringify(refs);
      if (combinations.has(combination))
        throw new BadRequestException('SKU trùng tổ hợp phân loại.');
      combinations.add(combination);
      // Older clients omit IDs: retain only an unambiguous exact value match.
      const matches = existing.filter((sku) =>
        input.id !== undefined
          ? sku.id === input.id
          : sku.value === input.value,
      );
      if (
        (input.id !== undefined && matches.length !== 1) ||
        matches.length > 1
      ) {
        throw new BadRequestException(
          'SKU không thuộc sản phẩm hoặc không xác định được. Hãy tải lại.',
        );
      }
      const current = matches[0];
      if (current && retained.has(current.id))
        throw new BadRequestException('ID SKU bị gửi trùng.');
      if (current) retained.add(current.id);
      return { input, current };
    });

    await this.assertSellerSkusUnique(tx, productId, inputs);
    const now = new Date();
    const currentVariants = await tx.variant.findMany({
      where: { productId, deletedAt: null },
      orderBy: { id: 'asc' },
      include: {
        options: { where: { deletedAt: null }, orderBy: { id: 'asc' } },
      },
    });
    const unchanged =
      JSON.stringify(
        currentVariants.map((v) => ({
          name: v.name,
          options: v.options.map((o) => ({ value: o.value })),
        })),
      ) === JSON.stringify(variants);
    let optionIds: number[][];
    if (unchanged) {
      optionIds = currentVariants.map((v) => v.options.map((o) => o.id));
    } else {
      await tx.variantOption.updateMany({
        where: { variant: { productId }, deletedAt: null },
        data: { deletedAt: now },
      });
      await tx.variant.updateMany({
        where: { productId, deletedAt: null },
        data: { deletedAt: now },
      });
      optionIds = await this.createVariants(tx, productId, variants, ownerId);
    }
    await tx.sKU.updateMany({
      where: { productId, deletedAt: null, id: { notIn: [...retained] } },
      data: { deletedAt: now, updatedById: ownerId },
    });

    for (const { input, current } of resolved) {
      let skuId: number;
      const fields = {
        value: input.value,
        price: input.price,
        images: input.images as Prisma.InputJsonValue,
        updatedById: ownerId,
        ...skuOpsFields(input),
      };
      if (current) {
        // Unchanged stock must not overwrite a purchase made after opening the form.
        const changeStock =
          input.expectedStock !== undefined &&
          input.stock !== input.expectedStock;
        if (
          input.expectedStock === undefined &&
          input.stock !== current.stock
        ) {
          throw new ConflictException(
            'Tồn kho đã thay đổi. Tải lại sản phẩm trước khi điều chỉnh.',
          );
        }
        const updated = await tx.sKU.updateMany({
          where: { id: current.id, deletedAt: null },
          data: fields,
        });
        if (updated.count !== 1)
          throw new ConflictException(
            'Tồn kho đã thay đổi. Tải lại sản phẩm trước khi điều chỉnh.',
          );
        skuId = current.id;
        // Sửa tồn trong form đi qua sổ kho, kèm điều kiện tồn đang thấy (GĐ1.7).
        if (changeStock) {
          await this.inventory.apply(tx, {
            skuId,
            delta: input.stock - input.expectedStock!,
            type: 'ADJUST',
            referenceType: 'PRODUCT',
            expectedStock: input.expectedStock,
            actorId: ownerId,
            reason: 'Sửa tồn trong form sản phẩm',
          });
        }
        await tx.skusVariantOption.deleteMany({ where: { skuId } });
      } else {
        const created = await tx.sKU.create({
          data: {
            ...fields,
            productId,
            stock: input.stock,
            createdById: ownerId,
          },
        });
        skuId = created.id;
        await this.inventory.recordInitial(tx, skuId, input.stock, ownerId);
      }
      if (input.optionRefs.length) {
        await tx.skusVariantOption.createMany({
          data: input.optionRefs.map((ref) => ({
            skuId,
            variantOptionId: optionIds[ref.variantIndex][ref.optionIndex],
          })),
        });
      }
    }
  }

  private async createSkus(
    tx: Prisma.TransactionClient,
    productId: number,
    variantOptionIds: number[][],
    skus: ProductSkuInput[],
    ownerId: number,
  ) {
    if (skus.length === 0) return;
    await this.assertSellerSkusUnique(tx, productId, skus);

    await tx.sKU.createMany({
      data: skus.map((s) => ({
        value: s.value,
        price: s.price,
        stock: s.stock,
        images: s.images as Prisma.InputJsonValue,
        productId,
        createdById: ownerId,
        ...skuOpsFields(s),
      })),
    });

    const createdSkus = await tx.sKU.findMany({
      where: { productId },
      orderBy: { id: 'asc' },
    });
    // Tồn ban đầu vào sổ kho để luôn đúng: stock = tổng movement (GĐ1.7).
    for (const sku of createdSkus) {
      await this.inventory.recordInitial(tx, sku.id, sku.stock, ownerId);
    }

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
}
