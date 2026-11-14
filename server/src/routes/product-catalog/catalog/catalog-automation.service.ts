import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client.js';
import { DomainEventsService } from '../../../shared/events/domain-events.service.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import {
  normalizeAttributeValue,
  reorderSuggestion,
  type AttributeValueInput,
} from './catalog.core.js';

/**
 * Phần tự động của catalog (GĐ5.5, 5.6, 5.8, 5.9):
 * - job `product:publish` đăng sản phẩm nháp đến giờ hẹn;
 * - SKU về 0 / có hàng lại → tự ẩn/hiện sản phẩm (nếu shop bật), báo người đăng ký "Báo khi có hàng";
 * - gợi ý số lượng cần nhập;
 * - giá trị thuộc tính theo danh mục.
 */
@Injectable()
export class CatalogAutomationService implements OnModuleInit {
  private readonly logger = new Logger(CatalogAutomationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly events: DomainEventsService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    this.jobs.registerRecurring('product:publish', 60_000, async () => {
      await this.publishDue();
    });
    this.events.on('STOCK_OUT', (e) => this.onStockOut(e.aggregateId));
    this.events.on('STOCK_RESTOCKED', (e) => this.onRestocked(e.aggregateId));
  }

  // ---------- GĐ5.6 ----------

  /** Đăng các bản nháp đã đến giờ hẹn (vẫn qua kiểm duyệt như thường: hiện khi được duyệt). */
  async publishDue(now = new Date()) {
    const res = await this.prisma.product.updateMany({
      where: { isDraft: true, publishAt: { lte: now }, deletedAt: null },
      data: { isDraft: false, isPublic: true, publishAt: null },
    });
    if (res.count) this.logger.log(`Đăng theo giờ hẹn: ${res.count} sản phẩm`);
    return res.count;
  }

  // ---------- GĐ5.8 ----------

  private async onStockOut(skuId: number) {
    const sku = await this.prisma.sKU.findUnique({
      where: { id: skuId },
      select: {
        product: {
          select: {
            id: true,
            isPublic: true,
            isDraft: true,
            createdById: true,
          },
        },
      },
    });
    const p = sku?.product;
    if (!p?.createdById || !p.isPublic || p.isDraft) return;
    const setting = await this.prisma.shopSetting.findUnique({
      where: { sellerId: p.createdById },
      select: { autoHideOutOfStock: true },
    });
    if (!setting?.autoHideOutOfStock) return;
    const inStock = await this.prisma.sKU.count({
      where: { productId: p.id, deletedAt: null, stock: { gt: 0 } },
    });
    if (inStock > 0) return;
    const hidden = await this.prisma.product.updateMany({
      where: { id: p.id, isPublic: true },
      data: { isPublic: false, autoHidden: true },
    });
    if (hidden.count) {
      await this.notifications.notifyShop(p.createdById, {
        type: 'PRODUCT',
        title: 'Đã tự ẩn sản phẩm hết hàng',
        message: `Sản phẩm #${p.id} hết hàng ở mọi phân loại nên được tạm ẩn. Nhập hàng lại thì sản phẩm tự hiện.`,
        referenceId: p.id,
        referenceType: 'PRODUCT',
      });
    }
  }

  private async onRestocked(skuId: number) {
    const sku = await this.prisma.sKU.findUnique({
      where: { id: skuId },
      select: {
        value: true,
        stock: true,
        product: {
          select: {
            id: true,
            autoHidden: true,
            isPublic: true,
            moderationStatus: true,
            translations: {
              where: { deletedAt: null },
              orderBy: { languageId: 'asc' },
              take: 1,
              select: { name: true },
            },
          },
        },
      },
    });
    if (!sku) return;
    const p = sku.product;
    // Chỉ hiện lại sản phẩm do hệ thống tự ẩn; seller tự ẩn thì giữ nguyên.
    let visible = p.isPublic;
    if (p.autoHidden) {
      const shown = await this.prisma.product.updateMany({
        where: { id: p.id, autoHidden: true },
        data: { isPublic: true, autoHidden: false },
      });
      visible = visible || shown.count > 0;
    }
    if (!visible || p.moderationStatus !== 'APPROVED' || sku.stock <= 0) return;
    // GĐ5.9: báo một lần cho từng người đăng ký; đánh dấu trước để chạy lại (at-least-once) không gửi trùng.
    const subs = await this.prisma.stockSubscription.findMany({
      where: { skuId, notifiedAt: null },
      select: { id: true, userId: true },
      take: 1000,
    });
    const name = p.translations[0]?.name ?? `Sản phẩm #${p.id}`;
    for (const s of subs) {
      const claimed = await this.prisma.stockSubscription.updateMany({
        where: { id: s.id, notifiedAt: null },
        data: { notifiedAt: new Date() },
      });
      if (claimed.count !== 1) continue;
      await this.notifications.notify({
        userId: s.userId,
        type: 'PRODUCT',
        title: 'Sản phẩm bạn chờ đã có hàng',
        message: `${name} (${sku.value}) đã có hàng trở lại. Đặt sớm kẻo hết!`,
        referenceId: p.id,
        referenceType: 'PRODUCT',
      });
    }
  }

  /** Gợi ý nhập hàng cho các SKU của shop (bán 14/30 ngày, đơn chưa hủy). */
  async reorderFor(shopId: number, skuIds: number[]) {
    if (!skuIds.length)
      return new Map<
        number,
        ReturnType<typeof reorderSuggestion> & {
          sold14: number;
          sold30: number;
        }
      >();
    const now = Date.now();
    const sold = async (days: number) => {
      const rows = await this.prisma.productSKUSnapshot.groupBy({
        by: ['skuId'],
        where: {
          skuId: { in: skuIds },
          sku: { product: { createdById: shopId } },
          order: {
            createdAt: { gte: new Date(now - days * 86_400_000) },
            status: { notIn: ['CANCELLED'] },
            deletedAt: null,
          },
        },
        _sum: { quantity: true },
      });
      return new Map(rows.map((r) => [r.skuId, r._sum.quantity ?? 0]));
    };
    const [s14, s30] = await Promise.all([sold(14), sold(30)]);
    const stocks = await this.prisma.sKU.findMany({
      where: { id: { in: skuIds } },
      select: { id: true, stock: true },
    });
    return new Map(
      stocks.map((s) => {
        const a = s14.get(s.id) ?? 0;
        const b = s30.get(s.id) ?? 0;
        return [
          s.id,
          { ...reorderSuggestion(s.stock, a, b), sold14: a, sold30: b },
        ];
      }),
    );
  }

  // ---------- GĐ5.9 ----------

  async subscribe(userId: number, skuId: number) {
    const sku = await this.prisma.sKU.findFirst({
      where: {
        id: skuId,
        deletedAt: null,
        product: {
          deletedAt: null,
          isPublic: true,
          moderationStatus: 'APPROVED',
        },
      },
      select: { stock: true },
    });
    if (!sku) throw new NotFoundException('Không tìm thấy phân loại sản phẩm.');
    if (sku.stock > 0)
      throw new BadRequestException('Phân loại này đang còn hàng.');
    await this.prisma.stockSubscription.upsert({
      where: { userId_skuId: { userId, skuId } },
      create: { userId, skuId },
      update: { notifiedAt: null, createdAt: new Date() },
    });
    return { skuId, subscribed: true };
  }

  async unsubscribe(userId: number, skuId: number) {
    await this.prisma.stockSubscription.deleteMany({
      where: { userId, skuId },
    });
    return { skuId, subscribed: false };
  }

  async mySubscriptions(userId: number, skuIds?: number[]) {
    const rows = await this.prisma.stockSubscription.findMany({
      where: {
        userId,
        notifiedAt: null,
        ...(skuIds?.length ? { skuId: { in: skuIds } } : {}),
      },
      select: { skuId: true },
    });
    return rows.map((r) => r.skuId);
  }

  // ---------- GĐ5.5 ----------

  /** Thuộc tính áp cho sản phẩm (theo các danh mục đang gắn) kèm giá trị hiện có. */
  async productAttributes(shopId: number, productId: number) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, createdById: shopId, deletedAt: null },
      select: {
        categories: { select: { categoryId: true } },
        attributeValues: true,
      },
    });
    if (!product)
      throw new NotFoundException('Không tìm thấy sản phẩm của shop.');
    const defs = await this.prisma.categoryAttribute.findMany({
      where: {
        categoryId: { in: product.categories.map((c) => c.categoryId) },
        deletedAt: null,
      },
      orderBy: [{ categoryId: 'asc' }, { sortOrder: 'asc' }, { id: 'asc' }],
    });
    return defs.map((d) => {
      const v = product.attributeValues.find((x) => x.attributeId === d.id);
      return {
        id: d.id,
        categoryId: d.categoryId,
        code: d.code,
        name: d.name,
        type: d.type,
        options: Array.isArray(d.options)
          ? (d.options as unknown[]).map(String)
          : [],
        unit: d.unit,
        required: d.required,
        value: v
          ? (v.valueOption ?? v.valueText ?? v.valueNumber ?? v.valueBool)
          : null,
      };
    });
  }

  async saveProductAttributes(
    shopId: number,
    productId: number,
    values: Array<{ attributeId: number; value: AttributeValueInput }>,
  ) {
    const defs = await this.productAttributes(shopId, productId);
    const errors: string[] = [];
    const writes: Array<(tx: Prisma.TransactionClient) => Promise<unknown>> =
      [];
    for (const { attributeId, value } of values) {
      const def = defs.find((d) => d.id === attributeId);
      if (!def) {
        errors.push(
          `Thuộc tính #${attributeId} không áp cho danh mục của sản phẩm`,
        );
        continue;
      }
      const r = normalizeAttributeValue(def, value);
      if (!r.ok) {
        errors.push(r.error);
        continue;
      }
      writes.push((tx) =>
        r.clear
          ? tx.productAttributeValue.deleteMany({
              where: { productId, attributeId },
            })
          : tx.productAttributeValue.upsert({
              where: { productId_attributeId: { productId, attributeId } },
              create: { productId, attributeId, ...r.data },
              update: r.data,
            }),
      );
    }
    // Thuộc tính bắt buộc chưa có giá trị và không được gửi lần này.
    for (const d of defs) {
      if (
        d.required &&
        d.value === null &&
        !values.some((v) => v.attributeId === d.id)
      )
        errors.push(`"${d.name}" là bắt buộc`);
    }
    if (errors.length) throw new BadRequestException(errors.join('; '));
    await this.prisma.$transaction(async (tx) => {
      for (const w of writes) await w(tx);
    });
    return this.productAttributes(shopId, productId);
  }

  /** Thuộc tính lọc được của một danh mục (cho bộ lọc phía người mua). */
  async filterableAttributes(categoryId: number) {
    const defs = await this.prisma.categoryAttribute.findMany({
      where: { categoryId, deletedAt: null, filterable: true },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        code: true,
        name: true,
        type: true,
        options: true,
        unit: true,
      },
    });
    return defs.map((d) => ({
      ...d,
      options: Array.isArray(d.options)
        ? (d.options as unknown[]).map(String)
        : [],
    }));
  }
}
