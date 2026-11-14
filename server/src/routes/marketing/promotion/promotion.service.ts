import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { ROLES } from '../../../shared/constants/role.constants.js';
import { MessageService } from '../../../shared/messages/index.js';
import { ProductRepository } from '../../../shared/repositories/product.repository.js';
import { PromotionRepository } from '../../../shared/repositories/promotion.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  CreatePromotionDto,
  promotionIssues,
  UpdatePromotionDto,
  type PromotionShape,
} from './dto/promotion.dto.js';

type FlashItemInput = NonNullable<CreatePromotionDto['flashItems']>[number];

@Injectable()
export class PromotionService {
  constructor(
    private readonly promotionRepository: PromotionRepository,
    private readonly productRepository: ProductRepository,
    private readonly messageService: MessageService,
    private readonly prisma: PrismaService,
  ) {}

  async findAll(userId: number, roleName: string) {
    if (roleName === ROLES.ADMIN) {
      return this.promotionRepository.findAll();
    }
    return this.promotionRepository.findByOwner(userId);
  }

  private async assertOwnership(id: number, userId: number, roleName: string) {
    const promotion = await this.promotionRepository.findById(id);
    if (!promotion) {
      throw new NotFoundException(this.messageService.t('promotionNotFound'));
    }
    if (roleName !== ROLES.ADMIN && promotion.createdById !== userId) {
      throw new BadRequestException(this.messageService.t('permissionDenied'));
    }
    return promotion;
  }

  /** GĐ6: flash sale sinh từ chiến dịch sàn do sàn quản lý (rút/hủy qua chiến dịch), shop không sửa/xóa. */
  private assertNotCampaign(promotion: { campaignSlotId?: number | null }) {
    if (promotion.campaignSlotId) {
      throw new BadRequestException(
        'Khuyến mãi này thuộc chiến dịch của sàn, không sửa hoặc xóa ở đây được.',
      );
    }
  }

  async findOne(id: number, userId: number, roleName: string) {
    return this.assertOwnership(id, userId, roleName);
  }

  private async assertProducts(productIds: number[], userId: number) {
    for (const productId of productIds) {
      const product = await this.productRepository.findOneByOwner(
        productId,
        userId,
      );
      if (!product) {
        throw new BadRequestException(this.messageService.t('productNotFound'));
      }
    }
  }

  /** SKU phải thuộc shop, giá sale thấp hơn giá gốc, số suất không vượt tồn hiện có. Trả productId của các SKU. */
  private async assertFlashItems(items: FlashItemInput[], userId: number) {
    if (!items.length) return [] as number[];
    const skus = await this.prisma.sKU.findMany({
      where: {
        id: { in: items.map((i) => i.skuId) },
        deletedAt: null,
        product: { createdById: userId, deletedAt: null },
      },
      select: {
        id: true,
        price: true,
        stock: true,
        value: true,
        productId: true,
      },
    });
    const byId = new Map(skus.map((s) => [s.id, s]));
    for (const item of items) {
      const sku = byId.get(item.skuId);
      if (!sku)
        throw new BadRequestException(
          `SKU #${item.skuId} không thuộc shop hoặc đã ngừng bán.`,
        );
      if (item.salePrice >= sku.price) {
        throw new BadRequestException(
          `Giá sale của "${sku.value}" phải thấp hơn giá gốc ${sku.price.toLocaleString('vi-VN')}đ.`,
        );
      }
      if (item.quota > sku.stock) {
        throw new BadRequestException(
          `Số suất của "${sku.value}" (${item.quota}) vượt tồn kho hiện có (${sku.stock}).`,
        );
      }
    }
    return [...new Set(skus.map((s) => s.productId))];
  }

  private validate(shape: PromotionShape) {
    const issues = promotionIssues(shape);
    if (issues.length)
      throw new BadRequestException(issues.map(([, m]) => m).join('; '));
  }

  private async assertCodeFree(
    code: string | undefined | null,
    exceptId?: number,
  ) {
    if (!code) return;
    const taken = await this.prisma.promotion.findFirst({
      where: { code, ...(exceptId ? { id: { not: exceptId } } : {}) },
      select: { id: true },
    });
    if (taken) throw new ConflictException(`Mã ${code} đã được dùng.`);
  }

  async create(dto: CreatePromotionDto, userId: number) {
    this.validate(dto);
    await this.assertCodeFree(dto.code);
    const flashItems = dto.type === 'FLASH_SALE' ? (dto.flashItems ?? []) : [];
    const flashProductIds = await this.assertFlashItems(flashItems, userId);
    const productIds = flashItems.length
      ? flashProductIds
      : (dto.productIds ?? []);
    await this.assertProducts(productIds, userId);

    const promotion = await this.prisma.promotion.create({
      data: {
        name: dto.name,
        type: dto.type,
        discountPercent: dto.discountPercent ?? 0,
        code: dto.type === 'VOUCHER' ? (dto.code ?? null) : null,
        startAt: dto.startAt ?? null,
        endAt: dto.endAt ?? null,
        maxUses: dto.maxUses ?? null,
        discountType:
          dto.type === 'VOUCHER' ? (dto.discountType ?? 'PERCENT') : 'PERCENT',
        discountAmount: dto.discountAmount ?? null,
        maxDiscount: dto.maxDiscount ?? null,
        minOrderValue: dto.minOrderValue ?? 0,
        perUserLimit: dto.perUserLimit ?? null,
        audience: dto.audience ?? 'ALL',
        comboType: dto.type === 'COMBO' ? (dto.comboType ?? null) : null,
        comboBuyQty: dto.comboBuyQty ?? null,
        comboGetQty: dto.comboGetQty ?? null,
        comboPercent: dto.comboPercent ?? null,
        comboPrice: dto.comboPrice ?? null,
        createdById: userId,
        products: { create: productIds.map((productId) => ({ productId })) },
        flashItems: {
          create: flashItems.map((f) => ({
            skuId: f.skuId,
            salePrice: f.salePrice,
            quota: f.quota,
            perUserLimit: f.perUserLimit ?? 3,
          })),
        },
      },
    });
    return this.promotionRepository.findById(promotion.id);
  }

  async update(
    id: number,
    dto: UpdatePromotionDto,
    userId: number,
    roleName: string,
  ) {
    const current = await this.assertOwnership(id, userId, roleName);
    this.assertNotCampaign(current);
    const ownerId = current.createdById;
    const merged: PromotionShape = {
      type: current.type,
      discountPercent: dto.discountPercent ?? current.discountPercent,
      code: dto.code ?? current.code,
      startAt: dto.startAt !== undefined ? dto.startAt : current.startAt,
      endAt: dto.endAt !== undefined ? dto.endAt : current.endAt,
      productIds: dto.productIds ?? current.products.map((p) => p.productId),
      discountType: dto.discountType ?? current.discountType,
      discountAmount:
        dto.discountAmount !== undefined
          ? dto.discountAmount
          : current.discountAmount,
      comboType:
        dto.comboType !== undefined ? dto.comboType : current.comboType,
      comboBuyQty:
        dto.comboBuyQty !== undefined ? dto.comboBuyQty : current.comboBuyQty,
      comboGetQty:
        dto.comboGetQty !== undefined ? dto.comboGetQty : current.comboGetQty,
      comboPercent:
        dto.comboPercent !== undefined
          ? dto.comboPercent
          : current.comboPercent,
      comboPrice:
        dto.comboPrice !== undefined ? dto.comboPrice : current.comboPrice,
      flashItems:
        dto.flashItems ?? current.flashItems.map((f) => ({ skuId: f.skuId })),
    };
    this.validate(merged);
    if (dto.code) await this.assertCodeFree(dto.code, id);
    if (dto.maxUses != null && dto.maxUses < current.usedCount) {
      throw new BadRequestException(
        `Tổng lượt không được nhỏ hơn số lượt đã dùng (${current.usedCount}).`,
      );
    }

    let productIds = dto.productIds;
    if (current.type === 'FLASH_SALE' && dto.flashItems) {
      productIds = await this.assertFlashItems(dto.flashItems, ownerId);
    }
    if (productIds) await this.assertProducts(productIds, ownerId);

    await this.prisma.$transaction(async (tx) => {
      if (current.type === 'FLASH_SALE' && dto.flashItems) {
        await this.syncFlashItems(tx, id, dto.flashItems);
      }
      await tx.promotion.update({
        where: { id },
        data: {
          name: dto.name,
          discountPercent: dto.discountPercent,
          code: current.type === 'VOUCHER' ? dto.code : undefined,
          startAt: dto.startAt,
          endAt: dto.endAt,
          maxUses: dto.maxUses,
          isActive: dto.isActive,
          discountType:
            current.type === 'VOUCHER' ? dto.discountType : undefined,
          discountAmount: dto.discountAmount,
          maxDiscount: dto.maxDiscount,
          minOrderValue: dto.minOrderValue,
          perUserLimit: dto.perUserLimit,
          audience: dto.audience,
          comboType: current.type === 'COMBO' ? dto.comboType : undefined,
          comboBuyQty: dto.comboBuyQty,
          comboGetQty: dto.comboGetQty,
          comboPercent: dto.comboPercent,
          comboPrice: dto.comboPrice,
          products: productIds
            ? {
                deleteMany: {},
                create: productIds.map((productId) => ({ productId })),
              }
            : undefined,
        },
      });
    });
    return this.promotionRepository.findById(id);
  }

  /**
   * Cập nhật danh sách SKU của flash sale đang có lượt bán:
   * sửa giá/suất (suất không nhỏ hơn số đã bán), thêm SKU mới, chỉ bỏ SKU chưa bán suất nào.
   */
  private async syncFlashItems(
    tx: Prisma.TransactionClient,
    promotionId: number,
    items: FlashItemInput[],
  ) {
    const existing = await tx.flashSaleItem.findMany({
      where: { promotionId },
    });
    const bySku = new Map(existing.map((e) => [e.skuId, e]));
    const keep = new Set(items.map((i) => i.skuId));
    for (const e of existing) {
      if (!keep.has(e.skuId)) {
        if (e.sold > 0)
          throw new BadRequestException(
            `Không bỏ được SKU #${e.skuId} vì đã bán ${e.sold} suất.`,
          );
        await tx.flashSaleItem.delete({ where: { id: e.id } });
      }
    }
    for (const i of items) {
      const e = bySku.get(i.skuId);
      if (!e) {
        await tx.flashSaleItem.create({
          data: {
            promotionId,
            skuId: i.skuId,
            salePrice: i.salePrice,
            quota: i.quota,
            perUserLimit: i.perUserLimit ?? 3,
          },
        });
        continue;
      }
      // Điều kiện trên dòng để không đè số đã bán vừa tăng do đơn đồng thời.
      const updated = await tx.flashSaleItem.updateMany({
        where: { id: e.id, sold: { lte: i.quota } },
        data: {
          salePrice: i.salePrice,
          quota: i.quota,
          perUserLimit: i.perUserLimit ?? e.perUserLimit,
        },
      });
      if (updated.count !== 1) {
        throw new BadRequestException(
          `Số suất của SKU #${i.skuId} không được nhỏ hơn số đã bán.`,
        );
      }
    }
  }

  async remove(id: number, userId: number, roleName: string) {
    this.assertNotCampaign(await this.assertOwnership(id, userId, roleName));
    return this.promotionRepository.softDelete(id);
  }

  /** GĐ2.8: flash sale đang chạy của một sản phẩm (công khai). */
  async publicFlashSale(productId: number) {
    const now = new Date();
    const rows = await this.prisma.promotion.findMany({
      where: {
        type: 'FLASH_SALE',
        isActive: true,
        deletedAt: null,
        startAt: { lte: now },
        endAt: { gte: now },
        flashItems: { some: { sku: { productId, deletedAt: null } } },
      },
      select: {
        id: true,
        name: true,
        endAt: true,
        flashItems: {
          where: { sku: { productId, deletedAt: null } },
          select: {
            skuId: true,
            salePrice: true,
            quota: true,
            sold: true,
            perUserLimit: true,
            sku: { select: { price: true } },
          },
        },
      },
      orderBy: { endAt: 'asc' },
    });
    return rows.map((p) => ({
      promotionId: p.id,
      name: p.name,
      endAt: p.endAt ? p.endAt.toISOString() : null,
      items: p.flashItems.map((f) => ({
        skuId: f.skuId,
        salePrice: f.salePrice,
        basePrice: f.sku.price,
        quota: f.quota,
        sold: f.sold,
        remaining: Math.max(0, f.quota - f.sold),
        perUserLimit: f.perUserLimit,
      })),
    }));
  }
}
