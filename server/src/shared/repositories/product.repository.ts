import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { generateSku } from '../utils/sku.util.js';
import { BaseRepository } from './base.repository.js';

const productIncludes = {
  translations: { where: { deletedAt: null }, include: { language: true } },
  variants: {
    where: { deletedAt: null },
    include: { options: { where: { deletedAt: null } } },
  },
  skus: {
    where: { deletedAt: null },
    include: {
      variantOptions: { include: { variantOption: { include: { variant: true } } } },
    },
  },
  categories: { include: { category: { include: { translations: { where: { deletedAt: null } } } } } },
  brand: { include: { translations: { where: { deletedAt: null } } } },
} satisfies Prisma.ProductInclude;

export type ProductWithRelations = Prisma.ProductGetPayload<{
  include: typeof productIncludes;
}>;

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
  categoryId?: number;
  minPrice?: number;
  maxPrice?: number;
  keyword?: string;
  sortBy?: 'price' | 'createdAt';
  order?: 'asc' | 'desc';
}

@Injectable()
export class ProductRepository extends BaseRepository {
  async findAllPublic(filters: PublicProductFilters) {
    const { brandId, categoryId, minPrice, maxPrice, keyword, sortBy, order } =
      filters;

    return this.prisma.product.findMany({
      where: {
        deletedAt: null,
        isPublic: true,
        brandId: brandId ?? undefined,
        virtualPrice: {
          gte: minPrice ?? undefined,
          lte: maxPrice ?? undefined,
        },
        categories: categoryId ? { some: { categoryId } } : undefined,
        translations: keyword
          ? {
              some: {
                name: { contains: keyword, mode: 'insensitive' },
                deletedAt: null,
              },
            }
          : undefined,
      },
      include: productIncludes,
      orderBy:
        sortBy === 'price'
          ? { virtualPrice: order }
          : { createdAt: order },
    });
  }

  async findById(id: number) {
    return this.prisma.product.findFirst({
      where: { id, deletedAt: null },
      include: productIncludes,
    });
  }

  async findAll() {
    return this.prisma.product.findMany({
      where: { deletedAt: null },
      include: productIncludes,
      orderBy: { id: 'desc' },
    });
  }

  async findAllByOwner(ownerId: number) {
    return this.prisma.product.findMany({
      where: { createdById: ownerId, deletedAt: null },
      include: productIncludes,
      orderBy: { id: 'desc' },
    });
  }

  async findOneByOwner(id: number, ownerId: number) {
    return this.prisma.product.findFirst({
      where: { id, createdById: ownerId, deletedAt: null },
      include: productIncludes,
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
          variants: {
            create: data.variants.map((v) => ({
              name: v.name,
              createdBy: { connect: { id: data.ownerId } },
              options: {
                create: v.options.map((o) => ({
                  value: o.value,
                  createdBy: { connect: { id: data.ownerId } },
                })),
              },
            })),
          },
        },
        include: { variants: { include: { options: true } } },
      });

      await this.createSkus(
        tx,
        product.id,
        product.variants.map((variant) => variant.options.map((o) => o.id)),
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
          variants:
            data.variants !== undefined
              ? {
                  create: data.variants.map((v) => ({
                    name: v.name,
                    createdBy: { connect: { id: data.updatedById } },
                    options: {
                      create: v.options.map((o) => ({
                        value: o.value,
                        createdBy: { connect: { id: data.updatedById } },
                      })),
                    },
                  })),
                }
              : undefined,
        },
      });

      if (data.skus !== undefined && data.variants !== undefined) {
        const createdVariants = await tx.variant.findMany({
          where: { productId: id },
          include: { options: true },
          orderBy: { id: 'asc' },
        });
        await this.createSkus(
          tx,
          id,
          createdVariants.map((variant) => variant.options.map((o) => o.id)),
          data.skus,
          data.updatedById,
        );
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
      include: productIncludes,
    });
  }
}
