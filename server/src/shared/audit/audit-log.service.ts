import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../services/prisma.service.js';

/** Hành động được ghi nhật ký (GĐ1.5). */
export type AuditAction =
  | 'ORDER_STATUS_CHANGED'
  | 'STOCK_ADJUSTED'
  | 'SKU_PRICE_CHANGED';

export interface AuditEntry {
  shopId: number;
  actorId?: number | null;
  action: AuditAction;
  entityType: 'ORDER' | 'SKU';
  entityId: number;
  before?: Prisma.InputJsonValue;
  after?: Prisma.InputJsonValue;
  note?: string | null;
}

type Db = PrismaService | Prisma.TransactionClient;

/** Nhật ký thao tác trên dữ liệu shop: chỉ ghi thêm, ghi cùng transaction với thay đổi. */
@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  log(db: Db, entry: AuditEntry) {
    return db.sellerAuditLog.create({
      data: {
        shopId: entry.shopId,
        actorId: entry.actorId ?? null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        before: entry.before,
        after: entry.after,
        note: entry.note ?? null,
      },
    });
  }

  /**
   * Đọc nhật ký của shop (GĐ1.5), mới nhất trước.
   * Kèm tên người thao tác và nhãn đối tượng (mã đơn, tên sản phẩm + phân loại) để hiển thị.
   */
  async list(
    shopId: number,
    filter: {
      action?: AuditAction;
      entityType?: 'ORDER' | 'SKU';
      entityId?: number;
      from?: Date;
      to?: Date;
      page: number;
      limit: number;
    },
  ) {
    const where: Prisma.SellerAuditLogWhereInput = {
      shopId,
      ...(filter.action ? { action: filter.action } : {}),
      ...(filter.entityType ? { entityType: filter.entityType } : {}),
      ...(filter.entityId ? { entityId: filter.entityId } : {}),
      ...(filter.from || filter.to
        ? { createdAt: { ...(filter.from ? { gte: filter.from } : {}), ...(filter.to ? { lte: filter.to } : {}) } }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.sellerAuditLog.findMany({
        where,
        orderBy: { id: 'desc' },
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      this.prisma.sellerAuditLog.count({ where }),
    ]);

    const actorIds = [...new Set(rows.map((r) => r.actorId).filter((id): id is number => id != null))];
    const skuIds = [...new Set(rows.filter((r) => r.entityType === 'SKU').map((r) => r.entityId))];
    const [actors, skus] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: actorIds } },
        select: { id: true, name: true, email: true, role: { select: { name: true } } },
      }),
      this.prisma.sKU.findMany({
        where: { id: { in: skuIds } },
        select: { id: true, value: true, sellerSku: true, product: { select: { id: true, translations: { where: { deletedAt: null }, select: { name: true }, take: 1 } } } },
      }),
    ]);
    const actorMap = new Map(actors.map((a) => [a.id, a]));
    const skuMap = new Map(skus.map((s) => [s.id, s]));

    const items = rows.map((r) => {
      const actor = r.actorId != null ? actorMap.get(r.actorId) : undefined;
      const sku = r.entityType === 'SKU' ? skuMap.get(r.entityId) : undefined;
      return {
        id: r.id,
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        entityLabel:
          r.entityType === 'ORDER'
            ? `Đơn #${r.entityId}`
            : sku
              ? `${sku.product.translations[0]?.name ?? `Sản phẩm #${sku.product.id}`} · ${sku.value}${sku.sellerSku ? ` (${sku.sellerSku})` : ''}`
              : `SKU #${r.entityId}`,
        productId: sku?.product.id ?? null,
        before: r.before ?? null,
        after: r.after ?? null,
        note: r.note,
        actor: actor
          ? { id: actor.id, name: actor.name, email: actor.email, role: actor.role?.name ?? null }
          : null,
        createdAt: r.createdAt.toISOString(),
      };
    });
    return { items, total, page: filter.page, limit: filter.limit };
  }
}
