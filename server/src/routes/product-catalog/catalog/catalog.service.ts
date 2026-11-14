import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { AuditLogService } from '../../../shared/audit/audit-log.service.js';
import {
  DEFAULT_LOW_STOCK_THRESHOLD,
  InventoryService,
} from '../../../shared/inventory/inventory.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { CatalogAutomationService } from './catalog-automation.service.js';
import {
  completeness,
  previewChanges,
  type SkuChange,
  type SkuCurrent,
} from './catalog.core.js';
import type { CatalogBulkProductDto } from './dto/catalog.dto.js';
import { syncProductDisplayPrice } from '../../../shared/utils/product-price.js';

const MAX_ROWS = 5000;

const nameOf = (translations: Array<{ name: string; description?: string }>) =>
  translations[0]?.name ?? '(chưa đặt tên)';

/**
 * Catalog quy mô lớn của shop (GĐ5): lưới sửa nhanh giá/tồn, thao tác hàng loạt, điểm hoàn thiện.
 * Đổi tồn đi qua sổ kho (InventoryService.apply có điều kiện tồn đang thấy); đổi giá/tồn ghi nhật ký thao tác.
 */
@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
    private readonly audit: AuditLogService,
    private readonly automation: CatalogAutomationService,
  ) {}

  private shopSkus(
    db: PrismaService | Prisma.TransactionClient,
    shopId: number,
  ) {
    return db.sKU.findMany({
      where: { product: { createdById: shopId, deletedAt: null } },
      select: {
        id: true,
        value: true,
        price: true,
        stock: true,
        sellerSku: true,
        lowStockThreshold: true,
        weightGram: true,
        deletedAt: true,
        productId: true,
        product: {
          select: {
            isPublic: true,
            moderationStatus: true,
            translations: {
              where: { deletedAt: null },
              orderBy: { languageId: 'asc' },
              select: { name: true },
              take: 1,
            },
          },
        },
      },
      orderBy: [{ productId: 'desc' }, { id: 'asc' }],
      take: MAX_ROWS,
    });
  }

  /** GĐ5.3: danh sách SKU cho lưới sửa nhanh (lọc tên/mã, chỉ sắp hết). */
  async listSkus(
    shopId: number,
    q: { q?: string; lowOnly?: boolean; page: number; limit: number },
  ) {
    const needle = q.q?.toLowerCase();
    const rows = (await this.shopSkus(this.prisma, shopId))
      .filter((s) => !s.deletedAt)
      .map((s) => ({
        skuId: s.id,
        productId: s.productId,
        productName: nameOf(s.product.translations),
        value: s.value,
        sellerSku: s.sellerSku,
        price: s.price,
        stock: s.stock,
        lowStockThreshold: s.lowStockThreshold,
        weightGram: s.weightGram,
        isPublic: s.product.isPublic,
        moderationStatus: s.product.moderationStatus,
      }))
      .filter(
        (r) =>
          !needle ||
          `${r.productName} ${r.value} ${r.sellerSku ?? ''} #${r.skuId}`
            .toLowerCase()
            .includes(needle),
      )
      .filter(
        (r) =>
          !q.lowOnly ||
          r.stock <= (r.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD),
      );
    const start = (q.page - 1) * q.limit;
    const pageRows = rows.slice(start, start + q.limit);
    // GĐ5.8: gợi ý nhập hàng theo lượng bán 14/30 ngày
    const reorder = await this.automation.reorderFor(
      shopId,
      pageRows.map((r) => r.skuId),
    );
    return {
      items: pageRows.map((r) => {
        const s = reorder.get(r.skuId);
        return {
          ...r,
          sold30: s?.sold30 ?? 0,
          daysLeft: s?.daysLeft ?? null,
          suggestReorder: s?.suggest ?? 0,
        };
      }),
      total: rows.length,
      page: q.page,
      limit: q.limit,
    };
  }

  private async previewIn(
    db: PrismaService | Prisma.TransactionClient,
    shopId: number,
    changes: SkuChange[],
  ) {
    const skus = await this.shopSkus(db, shopId);
    const current = new Map<number, SkuCurrent>(
      skus.map((s) => [
        s.id,
        {
          id: s.id,
          price: s.price,
          stock: s.stock,
          lowStockThreshold: s.lowStockThreshold,
          weightGram: s.weightGram,
          sellerSku: s.sellerSku,
          deleted: !!s.deletedAt,
        },
      ]),
    );
    const taken = new Map<string, number>();
    for (const s of skus)
      if (s.sellerSku && !s.deletedAt) taken.set(s.sellerSku, s.id);
    const rows = previewChanges(changes, current, taken);
    return { rows, current };
  }

  /** Xem trước: không ghi gì. */
  async preview(shopId: number, changes: SkuChange[]) {
    const { rows } = await this.previewIn(this.prisma, shopId, changes);
    return {
      rows,
      valid: rows.every((r) => r.ok),
      changedSkus: rows.filter((r) => r.diff.length).length,
    };
  }

  /** Áp: kiểm lại trong transaction; có một dòng lỗi thì không ghi dòng nào. */
  async apply(
    shopId: number,
    actorId: number,
    changes: SkuChange[],
    reason?: string,
  ) {
    const note = reason ?? 'Sửa nhanh hàng loạt';
    return this.prisma.$transaction(
      async (tx) => {
        const { rows, current } = await this.previewIn(tx, shopId, changes);
        const bad = rows.filter((r) => !r.ok);
        if (bad.length) {
          throw new BadRequestException(
            `Còn ${bad.length} dòng lỗi (SKU #${bad.map((r) => r.skuId).join(', #')}). Xem trước lại rồi sửa.`,
          );
        }
        let applied = 0;
        for (const row of rows) {
          if (!row.diff.length) continue;
          const change = changes.find((c) => c.skuId === row.skuId)!;
          const cur = current.get(row.skuId)!;
          const data: Prisma.SKUUncheckedUpdateManyInput = {
            updatedById: actorId,
          };
          for (const d of row.diff) {
            if (d.field === 'price') data.price = d.after as number;
            if (d.field === 'lowStockThreshold')
              data.lowStockThreshold = d.after as number | null;
            if (d.field === 'weightGram')
              data.weightGram = d.after as number | null;
            if (d.field === 'sellerSku')
              data.sellerSku = d.after as string | null;
          }
          const upd = await tx.sKU.updateMany({
            where: { id: row.skuId, deletedAt: null },
            data,
          });
          if (upd.count !== 1)
            throw new ConflictException(
              `SKU #${row.skuId} vừa thay đổi, tải lại rồi thử lại.`,
            );
          const stockDiff = row.diff.find((d) => d.field === 'stock');
          if (stockDiff) {
            const delta =
              (change.stock as number) - (change.expectedStock as number);
            await this.inventory.apply(tx, {
              skuId: row.skuId,
              delta,
              type: delta > 0 ? 'IMPORT' : 'ADJUST',
              referenceType: 'MANUAL',
              reason: note,
              actorId,
              expectedStock: change.expectedStock,
            });
            await this.audit.log(tx, {
              shopId,
              actorId,
              action: 'STOCK_ADJUSTED',
              entityType: 'SKU',
              entityId: row.skuId,
              before: { stock: change.expectedStock },
              after: { stock: change.stock },
              note,
            });
          }
          const priceDiff = row.diff.find((d) => d.field === 'price');
          if (priceDiff) {
            await this.audit.log(tx, {
              shopId,
              actorId,
              action: 'SKU_PRICE_CHANGED',
              entityType: 'SKU',
              entityId: row.skuId,
              before: { price: cur.price },
              after: { price: priceDiff.after },
              note,
            });
          }
          applied++;
        }
        // Giá SKU đổi → cập nhật giá hiển thị của sản phẩm trong cùng giao dịch
        const priced = rows
          .filter((r) => r.diff.some((d) => d.field === 'price'))
          .map((r) => r.skuId);
        if (priced.length) {
          const skus = await tx.sKU.findMany({
            where: { id: { in: priced } },
            select: { productId: true },
          });
          await syncProductDisplayPrice(
            tx,
            skus.map((k) => k.productId),
          );
        }
        return { applied, rows };
      },
      { timeout: 30_000 },
    );
  }

  /** GĐ5.7: sản phẩm kèm điểm hoàn thiện và gợi ý bổ sung. */
  async listProducts(
    shopId: number,
    q: {
      q?: string;
      sort: 'score_asc' | 'score_desc' | 'newest';
      page: number;
      limit: number;
    },
  ) {
    const products = await this.prisma.product.findMany({
      where: { createdById: shopId, deletedAt: null },
      select: {
        id: true,
        isPublic: true,
        moderationStatus: true,
        createdAt: true,
        translations: {
          where: { deletedAt: null },
          orderBy: { languageId: 'asc' },
          select: { name: true, description: true },
          take: 1,
        },
        categories: { select: { categoryId: true } },
        skus: {
          where: { deletedAt: null },
          select: {
            images: true,
            weightGram: true,
            sellerSku: true,
            stock: true,
            price: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_ROWS,
    });
    const needle = q.q?.toLowerCase();
    const rows = products
      .map((p) => {
        const name = nameOf(p.translations);
        const c = completeness({
          name,
          description: p.translations[0]?.description ?? '',
          categoryCount: p.categories.length,
          skus: p.skus,
        });
        return {
          productId: p.id,
          name,
          isPublic: p.isPublic,
          moderationStatus: p.moderationStatus,
          skuCount: p.skus.length,
          totalStock: p.skus.reduce((n, s) => n + s.stock, 0),
          minPrice: p.skus.length
            ? Math.min(...p.skus.map((s) => s.price))
            : null,
          categoryIds: p.categories.map((x) => x.categoryId),
          score: c.score,
          missing: c.missing,
          createdAt: p.createdAt,
        };
      })
      .filter(
        (r) =>
          !needle || `${r.name} #${r.productId}`.toLowerCase().includes(needle),
      );
    if (q.sort === 'score_asc')
      rows.sort((a, b) => a.score - b.score || b.productId - a.productId);
    if (q.sort === 'score_desc')
      rows.sort((a, b) => b.score - a.score || b.productId - a.productId);
    const averageScore = rows.length
      ? Math.round(rows.reduce((n, r) => n + r.score, 0) / rows.length)
      : 0;
    const start = (q.page - 1) * q.limit;
    return {
      items: rows
        .slice(start, start + q.limit)
        .map(({ createdAt: _c, ...r }) => r),
      total: rows.length,
      page: q.page,
      limit: q.limit,
      averageScore,
    };
  }

  /** GĐ5.4: ẩn/hiện, gắn/bỏ danh mục, áp khuyến mãi cho nhiều sản phẩm. Sản phẩm không thuộc shop bị bỏ qua. */
  async bulkProducts(
    shopId: number,
    actorId: number,
    dto: CatalogBulkProductDto,
  ) {
    const owned = await this.prisma.product.findMany({
      where: {
        id: { in: dto.productIds },
        createdById: shopId,
        deletedAt: null,
      },
      select: { id: true },
    });
    const ownedIds = owned.map((p) => p.id);
    const skipped = dto.productIds
      .filter((id) => !ownedIds.includes(id))
      .map((productId) => ({
        productId,
        reason: 'Không thuộc shop hoặc đã xóa',
      }));
    if (!ownedIds.length) return { action: dto.action, changed: 0, skipped };

    let changed = 0;
    if (dto.action === 'HIDE' || dto.action === 'SHOW') {
      changed = (
        await this.prisma.product.updateMany({
          where: { id: { in: ownedIds } },
          data: { isPublic: dto.action === 'SHOW', updatedById: actorId },
        })
      ).count;
    } else if (
      dto.action === 'ADD_CATEGORY' ||
      dto.action === 'REMOVE_CATEGORY'
    ) {
      const cat = await this.prisma.category.findFirst({
        where: { id: dto.categoryId, deletedAt: null },
        select: { id: true },
      });
      if (!cat) throw new BadRequestException('Danh mục không tồn tại.');
      changed =
        dto.action === 'ADD_CATEGORY'
          ? (
              await this.prisma.productsCategory.createMany({
                data: ownedIds.map((productId) => ({
                  productId,
                  categoryId: cat.id,
                })),
                skipDuplicates: true,
              })
            ).count
          : (
              await this.prisma.productsCategory.deleteMany({
                where: { categoryId: cat.id, productId: { in: ownedIds } },
              })
            ).count;
    } else {
      const promo = await this.prisma.promotion.findFirst({
        where: { id: dto.promotionId, createdById: shopId, deletedAt: null },
        select: { id: true, type: true },
      });
      if (!promo)
        throw new BadRequestException(
          'Không tìm thấy chương trình khuyến mãi của shop.',
        );
      if (promo.type !== 'DISCOUNT' && promo.type !== 'COMBO') {
        throw new BadRequestException(
          'Chỉ áp hàng loạt được cho Giảm giá sản phẩm và Combo (Flash sale chọn theo SKU, voucher áp cả shop).',
        );
      }
      changed = (
        await this.prisma.promotionProduct.createMany({
          data: ownedIds.map((productId) => ({
            promotionId: promo.id,
            productId,
          })),
          skipDuplicates: true,
        })
      ).count;
    }
    return { action: dto.action, changed, skipped };
  }
}
