import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { generateSku } from '../../common/utils/sku.util.js';
import {
  getProductIncludes,
  hydrateProducts,
  storedVariants,
} from './product.includes.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import { syncProductDisplayPrice } from '../../common/utils/product-price.js';
import { ProductSkuRepository } from './product-sku.repository.js';
import {
  ProductCreateData,
  ProductUpdateData,
  optionIdMatrix,
  toStoredVariants,
} from './product.types.js';

@Injectable()
export class ProductRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly skus: ProductSkuRepository,
  ) {}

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
          categoryIds: data.categoryIds,
          variants: toStoredVariants(
            data.variants,
          ) as unknown as Prisma.InputJsonValue,
        },
      });

      const optionIdsByVariant = optionIdMatrix(
        storedVariants(product.variants),
      );

      await this.skus.createSkus(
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
          categoryIds: data.categoryIds,
        },
      });

      if (data.variants !== undefined) {
        await this.skus.updateSkus(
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
        categoryIds: true,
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
      categoryIds: p.categoryIds,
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

  private async findByIdWithTx(tx: Prisma.TransactionClient, id: number) {
    const product = await tx.product.findFirst({
      where: { id, deletedAt: null },
      include: getProductIncludes(),
    });
    return product ? (await hydrateProducts(tx, [product]))[0] : null;
  }
}
