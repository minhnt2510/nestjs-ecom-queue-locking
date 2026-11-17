import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  InventoryMovementType,
  Prisma,
} from '../../../generated/prisma/client.js';
import { DomainEventsService } from '../../core/events/domain-events.service.js';
import { MessageService } from '../../core/i18n/messages.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

/** Ngưỡng "sắp hết" mặc định khi SKU chưa đặt `lowStockThreshold`. */
export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export type InventoryReference =
  'ORDER' | 'PAYMENT_INTENT' | 'PRODUCT' | 'SKU' | 'MANUAL' | 'RETURN_ITEM';

export interface StockChange {
  skuId: number;
  /** Có dấu: âm là xuất, dương là nhập. */
  delta: number;
  type: InventoryMovementType;
  referenceType?: InventoryReference;
  referenceId?: number | null;
  reason?: string | null;
  actorId?: number | null;
  /** Chỉ áp nếu tồn hiện tại đúng bằng giá trị này (chống ghi đè khi hai người cùng sửa). */
  expectedStock?: number;
}

type SkuRow = {
  stock: number;
  shopId: number | null;
  lowStockThreshold: number | null;
};

/**
 * Sổ kho (GĐ1.6). Mọi thay đổi `SKU.stock` phải đi qua `apply()`:
 * - Xuất kho có điều kiện `stock >= số lượng` ngay trong câu UPDATE, nên không bao giờ âm kho
 *   dù nhiều giao dịch chạy đồng thời.
 * - Mỗi thay đổi ghi một `InventoryMovement`; unique (type, referenceType, referenceId, skuId)
 *   làm cùng một sự kiện (ví dụ hoàn kho khi hủy đơn #12) không thể ghi hai lần.
 * - Khi tồn vượt xuống dưới ngưỡng, ghi sự kiện STOCK_LOW vào outbox.
 */
@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: DomainEventsService,
    private readonly messages: MessageService,
  ) {}

  async apply(tx: Prisma.TransactionClient, change: StockChange) {
    if (!Number.isInteger(change.delta) || change.delta === 0) return null;
    const qty = Math.abs(change.delta);
    let rows: SkuRow[];
    if (change.delta < 0) {
      rows = await tx.$queryRaw<SkuRow[]>`
        UPDATE "SKU" s
           SET "stock" = s."stock" - ${qty}, "updatedAt" = (now() AT TIME ZONE 'UTC')
          FROM "Product" p
         WHERE s."id" = ${change.skuId} AND p."id" = s."productId"
           AND s."deletedAt" IS NULL
           AND s."stock" >= ${qty}
           ${change.expectedStock !== undefined ? Prisma.sql`AND s."stock" = ${change.expectedStock}` : Prisma.empty}
        RETURNING s."stock", p."createdById" AS "shopId", s."lowStockThreshold"`;
    } else {
      rows = await tx.$queryRaw<SkuRow[]>`
        UPDATE "SKU" s
           SET "stock" = s."stock" + ${qty}, "updatedAt" = (now() AT TIME ZONE 'UTC')
          FROM "Product" p
         WHERE s."id" = ${change.skuId} AND p."id" = s."productId"
           ${change.expectedStock !== undefined ? Prisma.sql`AND s."stock" = ${change.expectedStock}` : Prisma.empty}
        RETURNING s."stock", p."createdById" AS "shopId", s."lowStockThreshold"`;
    }
    const row = rows[0];
    if (!row) {
      if (change.expectedStock !== undefined) {
        throw new ConflictException(
          'Tồn kho đã thay đổi. Tải lại rồi thử lại.',
        );
      }
      throw new BadRequestException(this.messages.t('insufficientStock'));
    }
    await this.record(tx, change, row.stock, row.shopId);

    const threshold = row.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
    const before = row.stock - change.delta;
    if (change.delta < 0 && before > threshold && row.stock <= threshold) {
      await this.events.emit(tx, {
        type: 'STOCK_LOW',
        aggregateType: 'SKU',
        aggregateId: change.skuId,
        shopId: row.shopId,
        payload: { before, after: row.stock, threshold },
      });
    }
    if (change.delta < 0 && before > 0 && row.stock === 0) {
      await this.events.emit(tx, {
        type: 'STOCK_OUT',
        aggregateType: 'SKU',
        aggregateId: change.skuId,
        shopId: row.shopId,
        payload: { before },
      });
    }
    if (change.delta > 0 && before <= 0 && row.stock > 0) {
      await this.events.emit(tx, {
        type: 'STOCK_RESTOCKED',
        aggregateType: 'SKU',
        aggregateId: change.skuId,
        shopId: row.shopId,
        payload: { after: row.stock },
      });
    }
    return { stockAfter: row.stock, shopId: row.shopId };
  }

  /** Ghi số dư đầu cho SKU vừa tạo (tồn đã được đặt khi tạo, không đổi thêm). */
  async recordInitial(
    tx: Prisma.TransactionClient,
    skuId: number,
    stock: number,
    actorId?: number | null,
  ) {
    const sku = await tx.sKU.findUnique({
      where: { id: skuId },
      select: { product: { select: { createdById: true } } },
    });
    await this.record(
      tx,
      {
        skuId,
        delta: stock,
        type: 'INITIAL',
        referenceType: 'SKU',
        referenceId: skuId,
        reason: 'Tồn ban đầu khi tạo SKU',
        actorId,
      },
      stock,
      sku?.product.createdById ?? null,
    );
  }

  private async record(
    tx: Prisma.TransactionClient,
    change: StockChange,
    stockAfter: number,
    shopId: number | null,
  ) {
    try {
      await tx.inventoryMovement.create({
        data: {
          skuId: change.skuId,
          shopId,
          type: change.type,
          quantity: change.delta,
          stockAfter,
          reason: change.reason ?? null,
          referenceType: change.referenceType ?? null,
          referenceId: change.referenceId ?? null,
          actorId: change.actorId ?? null,
        },
      });
    } catch (error) {
      // Unique theo sự kiện: sự kiện này đã tác động kho rồi → hủy cả transaction.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Thay đổi tồn kho của sự kiện này đã được ghi trước đó.',
        );
      }
      throw error;
    }
  }

  // ─── Màn Kho của seller (GĐ1.8) ─────────────────────────────────────────

  /** SKU của shop kèm tồn có thể bán, đang giữ cho thanh toán và tồn thực. */
  async overview(
    shopId: number,
    filter: { q?: string; lowOnly?: boolean; page: number; limit: number },
  ) {
    const q = filter.q?.trim();
    const where: Prisma.SKUWhereInput = {
      deletedAt: null,
      product: { createdById: shopId, deletedAt: null },
      ...(q
        ? {
            OR: [
              { value: { contains: q, mode: 'insensitive' } },
              { sellerSku: { contains: q, mode: 'insensitive' } },
              { barcode: { contains: q } },
              {
                product: {
                  translations: {
                    some: { name: { contains: q, mode: 'insensitive' } },
                  },
                },
              },
            ],
          }
        : {}),
    };
    const skus = await this.prisma.sKU.findMany({
      where,
      orderBy: [{ stock: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        value: true,
        sellerSku: true,
        barcode: true,
        price: true,
        stock: true,
        lowStockThreshold: true,
        images: true,
        productId: true,
        product: {
          select: {
            translations: {
              where: { deletedAt: null },
              select: { name: true },
              take: 1,
            },
          },
        },
      },
    });
    const reserved = await this.reservedBySku(skus.map((s) => s.id));
    const rows = skus
      .map((s) => {
        const threshold = s.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
        const held = reserved.get(s.id) ?? 0;
        return {
          skuId: s.id,
          productId: s.productId,
          productName: s.product.translations[0]?.name ?? '',
          value: s.value,
          sellerSku: s.sellerSku,
          barcode: s.barcode,
          price: s.price,
          images: s.images,
          available: s.stock,
          reserved: held,
          onHand: s.stock + held,
          lowStockThreshold: threshold,
          low: s.stock <= threshold,
        };
      })
      .filter((r) => !filter.lowOnly || r.low);
    const lowCount = filter.lowOnly
      ? rows.length
      : rows.filter((r) => r.low).length;
    const start = (filter.page - 1) * filter.limit;
    return {
      items: rows.slice(start, start + filter.limit),
      total: rows.length,
      lowCount,
      page: filter.page,
      limit: filter.limit,
    };
  }

  /** Số lượng đang giữ cho các giao dịch VNPAY chưa hết hạn (đã trừ khỏi `stock`). */
  private async reservedBySku(skuIds: number[]) {
    if (skuIds.length === 0) return new Map<number, number>();
    const rows = await this.prisma.paymentIntentItem.groupBy({
      by: ['skuId'],
      where: {
        skuId: { in: skuIds },
        paymentIntent: { status: 'PENDING', expiresAt: { gt: new Date() } },
      },
      _sum: { quantity: true },
    });
    return new Map(rows.map((r) => [r.skuId, r._sum.quantity ?? 0]));
  }

  async history(shopId: number, skuId: number, page: number, limit: number) {
    await this.assertOwned(this.prisma, shopId, skuId);
    const where = { skuId };
    const [items, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);
    return { items, total, page, limit };
  }

  /**
   * Seller nhập hoặc điều chỉnh tồn (GĐ1.8): bắt buộc lý do, kèm tồn đang thấy để
   * không ghi đè đơn vừa bán. `mode = SET` đặt về số tuyệt đối, `DELTA` cộng/trừ.
   */
  async adjust(
    shopId: number,
    actorId: number,
    input: {
      skuId: number;
      mode: 'SET' | 'DELTA';
      quantity: number;
      expectedStock: number;
      reason: string;
      type?: 'ADJUST' | 'IMPORT';
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const sku = await this.assertOwned(tx, shopId, input.skuId);
      if (sku.deletedAt) throw new BadRequestException('SKU đã ngừng bán.');
      const target =
        input.mode === 'SET'
          ? input.quantity
          : input.expectedStock + input.quantity;
      if (target < 0) throw new BadRequestException('Tồn kho không được âm.');
      const delta = target - input.expectedStock;
      if (delta === 0)
        throw new BadRequestException('Số lượng không thay đổi.');
      const result = await this.apply(tx, {
        skuId: input.skuId,
        delta,
        type:
          input.type ??
          (delta > 0 && input.mode === 'DELTA' ? 'IMPORT' : 'ADJUST'),
        referenceType: 'MANUAL',
        reason: input.reason,
        actorId,
        expectedStock: input.expectedStock,
      });
      return { skuId: input.skuId, stock: result?.stockAfter ?? target };
    });
  }

  private async assertOwned(
    db: PrismaService | Prisma.TransactionClient,
    shopId: number,
    skuId: number,
  ) {
    const sku = await db.sKU.findUnique({
      where: { id: skuId },
      select: {
        id: true,
        deletedAt: true,
        product: { select: { createdById: true } },
      },
    });
    if (!sku) throw new NotFoundException('Không tìm thấy SKU.');
    if (sku.product.createdById !== shopId)
      throw new ForbiddenException(this.messages.t('permissionDenied'));
    return sku;
  }

  /** Đối chiếu sổ kho (GĐ1.10): SKU có `stock` khác tổng movement. */
  async reconcile(shopId?: number) {
    return this.prisma.$queryRaw<
      { skuId: number; stock: number; ledger: number }[]
    >`
      SELECT s."id" AS "skuId", s."stock", COALESCE(SUM(m."quantity"), 0)::int AS "ledger"
        FROM "SKU" s
        JOIN "Product" p ON p."id" = s."productId"
        LEFT JOIN "InventoryMovement" m ON m."skuId" = s."id"
       ${shopId !== undefined ? Prisma.sql`WHERE p."createdById" = ${shopId}` : Prisma.empty}
       GROUP BY s."id", s."stock"
      HAVING s."stock" <> COALESCE(SUM(m."quantity"), 0)
       ORDER BY s."id"`;
  }
}
