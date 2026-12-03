import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  getProductIncludes,
  hydrateProducts,
  storedVariants,
} from './product.includes.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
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
          name: data.name,
          description: data.description,
          attributes: data.attributes ?? {},
          isPublic: data.isPublic,
          seller: { connect: { id: data.ownerId } },
          ...(data.brandId ? { brand: { connect: { id: data.brandId } } } : {}),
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

      return this.findByIdWithTx(tx, product.id);
    });
  }

  /** A2.5: đổi trạng thái kiểm duyệt (không đụng giá/tồn/nội dung). Trả true nếu đã đổi. */
  async moderate(id: number, status: 'PENDING' | 'APPROVED' | 'REJECTED') {
    const res = await this.prisma.product.updateMany({
      where: { id, deletedAt: null, moderationStatus: { not: status } },
      data: { moderationStatus: status },
    });
    return res.count === 1;
  }

  async update(id: number, data: ProductUpdateData) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize catalog edits. Never delete SKUs referenced by orders or payments.
      await tx.$queryRaw`SELECT id FROM "Product" WHERE id = ${id} FOR UPDATE`;
      await tx.product.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description,
          attributes: data.attributes,
          isPublic: data.isPublic,
          moderationStatus: data.moderationStatus,
          brand:
            data.brandId === null
              ? { disconnect: true }
              : data.brandId
                ? { connect: { id: data.brandId } }
                : undefined,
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

      return this.findByIdWithTx(tx, id);
    });
  }

  /** Nội dung hiện tại để biết seller có đổi nội dung (cần duyệt lại) hay không. */
  async contentSnapshot(id: number) {
    const p = await this.prisma.product.findUniqueOrThrow({
      where: { id },
      select: {
        name: true,
        description: true,
        categoryIds: true,
        skus: {
          where: { deletedAt: null },
          orderBy: { id: 'asc' },
          select: { image: true },
        },
      },
    });
    return {
      name: p.name,
      description: p.description,
      categoryIds: p.categoryIds,
      skuImages: p.skus.map((s) => s.image),
    };
  }

  async softDelete(id: number) {
    return this.prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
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
