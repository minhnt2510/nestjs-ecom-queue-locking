import { createHash } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import type {
  AutomationLogStatus,
  AutomationRule,
  ShopAutomation,
} from '../../../../generated/prisma/client.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { reorderSuggestion } from '../../product-catalog/catalog/catalog.core.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import { OrderService } from '../../ordering/order/order.service.js';
import { PromotionService } from '../../marketing/promotion/promotion.service.js';
import { ShipmentService } from '../../logistics/shipping/shipment.service.js';
import type { UpdateAutomationDto } from './dto/automation.dto.js';

const DAY = 86_400_000;
/** Quy tắc chạy theo ngày: lượt quét mỗi giờ, mỗi shop tối đa một lần mỗi ~20 giờ */
const DAILY_GAP = 20 * 60 * 60 * 1000;
const DEFAULT_LOW_STOCK = 5;
const MAX_MARKDOWN_PRODUCTS = 50;
const VISIBLE_PRODUCT = {
  deletedAt: null,
  isPublic: true,
  isDraft: false,
  moderationStatus: 'APPROVED',
} as const;

type RunResult = {
  done: number;
  skipped: number;
  failed: number;
  message: string;
};

function errText(e: unknown) {
  if (e instanceof Error) return e.message;
  return String(e);
}

/**
 * Tự động hoá cho người bán (3 quy tắc). Các lượt quét chạy qua hàng đợi công việc trên PostgreSQL
 * (JobRunnerService) nên nhiều tiến trình không chạy trùng; thao tác trên đơn dùng kiểm tra trạng thái
 * (expectedFrom) nên một đơn không bao giờ bị xác nhận hai lần.
 */
@Injectable()
export class AutomationService implements OnModuleInit {
  private readonly logger = new Logger(AutomationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: JobRunnerService,
    private readonly orders: OrderService,
    private readonly shipments: ShipmentService,
    private readonly promotions: PromotionService,
    private readonly notifications: NotificationService,
  ) {}

  onModuleInit() {
    this.jobs.registerRecurring('automation:auto-confirm', 60_000, async () => {
      await this.sweepAutoConfirm();
    });
    this.jobs.registerRecurring('automation:daily', 60 * 60_000, async () => {
      await this.sweepDaily();
    });
  }

  // ── Cấu hình ───────────────────────────────────────────────────────────

  async getSettings(shopId: number) {
    return (
      (await this.prisma.shopAutomation.findUnique({ where: { shopId } })) ??
      (await this.prisma.shopAutomation.create({ data: { shopId } }))
    );
  }

  async overview(shopId: number) {
    const since = new Date(Date.now() - 7 * DAY);
    const [settings, logs, grouped] = await Promise.all([
      this.getSettings(shopId),
      this.prisma.automationLog.findMany({
        where: { shopId },
        orderBy: { id: 'desc' },
        take: 50,
      }),
      this.prisma.automationLog.groupBy({
        by: ['rule', 'status'],
        where: { shopId, createdAt: { gte: since } },
        _count: { _all: true },
      }),
    ]);
    const stats: Record<string, Record<string, number>> = {};
    for (const g of grouped) {
      stats[g.rule] ??= {};
      stats[g.rule][g.status] = g._count._all;
    }
    return { settings, logs, stats7d: stats };
  }

  async update(shopId: number, dto: UpdateAutomationDto) {
    await this.getSettings(shopId);
    await this.prisma.shopAutomation.update({ where: { shopId }, data: dto });
    return this.overview(shopId);
  }

  /** Seller bấm "Chạy ngay" (vẫn tôn trọng điều kiện của quy tắc, bỏ qua giới hạn một lần mỗi ngày) */
  async runNow(shopId: number, rule: string) {
    const s = await this.getSettings(shopId);
    let result: RunResult;
    if (rule === 'AUTO_CONFIRM') result = await this.runAutoConfirm(s);
    else if (rule === 'MARKDOWN') result = await this.runMarkdown(s);
    else if (rule === 'LOW_STOCK') result = await this.runLowStock(s);
    else throw new NotFoundException('Quy tắc không tồn tại.');
    return { rule, ...result, overview: await this.overview(shopId) };
  }

  // ── Lượt quét định kỳ ──────────────────────────────────────────────────

  async sweepAutoConfirm() {
    const shops = await this.prisma.shopAutomation.findMany({
      where: { autoConfirmEnabled: true },
    });
    for (const s of shops) {
      try {
        await this.runAutoConfirm(s);
      } catch (e) {
        this.logger.warn(
          `Tự xác nhận đơn shop #${s.shopId} lỗi: ${errText(e)}`,
        );
      }
    }
  }

  async sweepDaily(now = new Date()) {
    const due = new Date(now.getTime() - DAILY_GAP);
    const shops = await this.prisma.shopAutomation.findMany({
      where: {
        OR: [
          {
            markdownEnabled: true,
            OR: [
              { markdownLastRunAt: null },
              { markdownLastRunAt: { lt: due } },
            ],
          },
          {
            lowStockEnabled: true,
            OR: [
              { lowStockLastRunAt: null },
              { lowStockLastRunAt: { lt: due } },
            ],
          },
        ],
      },
    });
    for (const s of shops) {
      try {
        if (
          s.markdownEnabled &&
          (!s.markdownLastRunAt || s.markdownLastRunAt < due)
        )
          await this.runMarkdown(s);
        if (
          s.lowStockEnabled &&
          (!s.lowStockLastRunAt || s.lowStockLastRunAt < due)
        )
          await this.runLowStock(s);
      } catch (e) {
        this.logger.warn(
          `Tự động hoá hằng ngày shop #${s.shopId} lỗi: ${errText(e)}`,
        );
      }
    }
  }

  // ── Quy tắc 1: tự xác nhận đơn ─────────────────────────────────────────

  private async runAutoConfirm(s: ShopAutomation): Promise<RunResult> {
    if (!s.autoConfirmEnabled)
      return { done: 0, skipped: 0, failed: 0, message: 'Quy tắc đang tắt.' };
    const pending = await this.prisma.order.findMany({
      where: {
        createdById: s.shopId,
        status: 'PENDING_CONFIRMATION',
        deletedAt: null,
      },
      select: {
        id: true,
        userId: true,
        totalAmount: true,
        paymentMethod: true,
      },
      orderBy: { id: 'asc' },
      take: 100,
    });
    let done = 0;
    let skipped = 0;
    let failed = 0;
    const skippedList: Array<{ orderId: number; reason: string }> = [];
    const risky =
      s.autoConfirmSkipRisky && pending.length
        ? new Set(
            (
              await this.prisma.riskCase.findMany({
                where: {
                  subjectType: 'BUYER',
                  subjectId: { in: [...new Set(pending.map((o) => o.userId))] },
                  status: { in: ['OPEN', 'IN_REVIEW'] },
                },
                select: { subjectId: true },
              })
            ).map((r) => r.subjectId),
          )
        : new Set<number>();

    for (const o of pending) {
      const reason =
        s.autoConfirmMaxAmount != null && o.totalAmount > s.autoConfirmMaxAmount
          ? `giá trị đơn vượt ngưỡng ${s.autoConfirmMaxAmount.toLocaleString('vi-VN')}đ`
          : risky.has(o.userId)
            ? 'khách đang bị gắn cờ rủi ro COD'
            : null;
      if (reason) {
        skipped++;
        skippedList.push({ orderId: o.id, reason });
        continue;
      }
      try {
        await this.orders.autoConfirmBySystem(
          o.id,
          'Tự động xác nhận theo quy tắc của shop',
        );
      } catch (e) {
        // Shop vừa xác nhận tay / khách vừa huỷ cùng lúc: không tính là lỗi.
        if (e instanceof ConflictException) continue;
        failed++;
        await this.log(
          s.shopId,
          'AUTO_CONFIRM',
          'FAILED',
          `Không tự xác nhận được đơn #${o.id}: ${errText(e)}`,
          'ORDER',
          o.id,
          null,
          `confirm-fail:${o.id}`,
        );
        continue;
      }
      done++;
      let shipNote = '';
      if (s.autoConfirmCreateShipment) {
        try {
          await this.shipments.create(o.id, s.shopId, 'SELLER');
          shipNote = ' và tạo vận đơn';
        } catch (e) {
          shipNote = ` (chưa tạo được vận đơn: ${errText(e)})`;
        }
      }
      await this.log(
        s.shopId,
        'AUTO_CONFIRM',
        'SUCCESS',
        `Đã tự xác nhận đơn #${o.id}${shipNote}.`,
        'ORDER',
        o.id,
        { totalAmount: o.totalAmount, paymentMethod: o.paymentMethod },
        `confirm:${o.id}`,
      );
    }
    // Gộp các đơn bị bỏ qua thành một dòng nhật ký; chỉ ghi lại khi danh sách thay đổi (tránh ngập nhật ký).
    if (skippedList.length) {
      const byReason = new Map<string, number[]>();
      for (const x of skippedList)
        byReason.set(x.reason, [...(byReason.get(x.reason) ?? []), x.orderId]);
      const summary = [...byReason]
        .map(([r, ids]) => `${ids.length} đơn do ${r}`)
        .join('; ');
      const key = createHash('sha1')
        .update(JSON.stringify(skippedList))
        .digest('hex')
        .slice(0, 16);
      await this.log(
        s.shopId,
        'AUTO_CONFIRM',
        'SKIPPED',
        `Để shop tự xử lý ${skippedList.length} đơn: ${summary}.`,
        null,
        null,
        { orders: skippedList.slice(0, 100) },
        `confirm-skip:${s.shopId}:${key}`,
      );
    }
    return {
      done,
      skipped,
      failed,
      message: pending.length
        ? `Xác nhận ${done}/${pending.length} đơn chờ, bỏ qua ${skipped}.`
        : 'Không có đơn chờ xác nhận.',
    };
  }

  // ── Quy tắc 2: xả hàng tồn lâu ─────────────────────────────────────────

  private async runMarkdown(s: ShopAutomation): Promise<RunResult> {
    await this.prisma.shopAutomation.update({
      where: { shopId: s.shopId },
      data: { markdownLastRunAt: new Date() },
    });
    if (!s.markdownEnabled)
      return { done: 0, skipped: 0, failed: 0, message: 'Quy tắc đang tắt.' };
    const now = new Date();
    const cutoff = new Date(now.getTime() - s.markdownIdleDays * DAY);

    const candidates = await this.prisma.product.findMany({
      where: {
        createdById: s.shopId,
        ...VISIBLE_PRODUCT,
        createdAt: { lt: cutoff },
        skus: { some: { deletedAt: null, stock: { gt: 0 } } },
        // không bán được đơn nào (trừ đơn huỷ) trong khoảng thời gian chờ
        NOT: {
          skus: {
            some: {
              snapshots: {
                some: {
                  order: {
                    createdAt: { gte: cutoff },
                    status: { not: 'CANCELLED' },
                  },
                },
              },
            },
          },
        },
        // chưa nằm trong chương trình giảm giá / flash sale đang hoặc sắp chạy
        promotions: {
          none: {
            promotion: {
              type: { in: ['DISCOUNT', 'FLASH_SALE'] },
              isActive: true,
              deletedAt: null,
              OR: [{ endAt: null }, { endAt: { gt: now } }],
            },
          },
        },
      },
      select: { id: true, translations: { select: { name: true }, take: 1 } },
      orderBy: { createdAt: 'asc' },
      take: MAX_MARKDOWN_PRODUCTS,
    });
    if (!candidates.length) {
      await this.log(
        s.shopId,
        'MARKDOWN',
        'SKIPPED',
        `Không có sản phẩm tồn quá ${s.markdownIdleDays} ngày cần xả.`,
        null,
        null,
        null,
        null,
      );
      return {
        done: 0,
        skipped: 0,
        failed: 0,
        message: 'Không có sản phẩm cần xả hàng.',
      };
    }
    const endAt = new Date(now.getTime() + s.markdownDurationDays * DAY);
    const label = now.toLocaleDateString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
    });
    try {
      const promo = await this.promotions.create(
        {
          type: 'DISCOUNT',
          name: `[Tự động] Xả hàng tồn ${label} (-${s.markdownPercent}%)`,
          discountPercent: s.markdownPercent,
          startAt: now,
          endAt,
          productIds: candidates.map((p) => p.id),
        } as Parameters<PromotionService['create']>[0],
        s.shopId,
      );
      const names = candidates.map(
        (p) => p.translations[0]?.name ?? `#${p.id}`,
      );
      await this.log(
        s.shopId,
        'MARKDOWN',
        'SUCCESS',
        `Tạo khuyến mãi giảm ${s.markdownPercent}% trong ${s.markdownDurationDays} ngày cho ${candidates.length} sản phẩm tồn lâu.`,
        'PROMOTION',
        promo?.id ?? null,
        {
          productIds: candidates.map((p) => p.id),
          products: names.slice(0, 10),
          endAt: endAt.toISOString(),
        },
        null,
      );
      await this.notifications.notifyShop(s.shopId, {
        type: 'PROMOTION',
        title: `🏷️ Tự động xả hàng tồn: ${candidates.length} sản phẩm`,
        message: `Giảm ${s.markdownPercent}% đến ${endAt.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}: ${names.slice(0, 3).join(', ')}${names.length > 3 ? '…' : ''}`,
        referenceId: promo?.id,
        referenceType: 'PROMOTION',
      });
      return {
        done: candidates.length,
        skipped: 0,
        failed: 0,
        message: `Đã tạo khuyến mãi cho ${candidates.length} sản phẩm.`,
      };
    } catch (e) {
      await this.log(
        s.shopId,
        'MARKDOWN',
        'FAILED',
        `Không tạo được khuyến mãi xả hàng: ${errText(e)}`,
        null,
        null,
        null,
        null,
      );
      return { done: 0, skipped: 0, failed: 1, message: errText(e) };
    }
  }

  // ── Quy tắc 3: báo cáo sắp hết hàng ────────────────────────────────────

  private async runLowStock(s: ShopAutomation): Promise<RunResult> {
    await this.prisma.shopAutomation.update({
      where: { shopId: s.shopId },
      data: { lowStockLastRunAt: new Date() },
    });
    if (!s.lowStockEnabled)
      return { done: 0, skipped: 0, failed: 0, message: 'Quy tắc đang tắt.' };
    const skus = await this.prisma.sKU.findMany({
      where: {
        deletedAt: null,
        product: { createdById: s.shopId, deletedAt: null, isDraft: false },
      },
      select: {
        id: true,
        value: true,
        stock: true,
        lowStockThreshold: true,
        product: {
          select: {
            id: true,
            translations: { select: { name: true }, take: 1 },
          },
        },
      },
    });
    const low = skus.filter(
      (k) => k.stock <= (k.lowStockThreshold ?? DEFAULT_LOW_STOCK),
    );
    if (!low.length) {
      await this.log(
        s.shopId,
        'LOW_STOCK',
        'SKIPPED',
        'Không có SKU nào dưới ngưỡng tồn kho.',
        null,
        null,
        null,
        null,
      );
      return {
        done: 0,
        skipped: 0,
        failed: 0,
        message: 'Không có SKU sắp hết hàng.',
      };
    }
    const ids = low.map((k) => k.id);
    const sold = async (days: number) => {
      const rows = await this.prisma.productSKUSnapshot.groupBy({
        by: ['skuId'],
        where: {
          skuId: { in: ids },
          order: {
            createdAt: { gte: new Date(Date.now() - days * DAY) },
            status: { not: 'CANCELLED' },
            deletedAt: null,
          },
        },
        _sum: { quantity: true },
      });
      return new Map(rows.map((r) => [r.skuId, r._sum.quantity ?? 0]));
    };
    const [s14, s30] = await Promise.all([sold(14), sold(30)]);
    const items = low
      .map((k) => {
        const r = reorderSuggestion(
          k.stock,
          s14.get(k.id) ?? 0,
          s30.get(k.id) ?? 0,
        );
        return {
          skuId: k.id,
          productId: k.product.id,
          name: `${k.product.translations[0]?.name ?? `#${k.product.id}`} (${k.value})`,
          stock: k.stock,
          threshold: k.lowStockThreshold ?? DEFAULT_LOW_STOCK,
          daysLeft: r.daysLeft,
          suggest: r.suggest,
        };
      })
      .sort((a, b) => a.stock - b.stock);
    const top = items
      .slice(0, 5)
      .map(
        (i) =>
          `${i.name}: còn ${i.stock}${i.suggest ? `, nên nhập ${i.suggest}` : ''}`,
      );
    await this.notifications.notifyShop(s.shopId, {
      type: 'PRODUCT',
      title: `⚠️ ${items.length} SKU sắp hết hàng`,
      message:
        top.join(' · ') +
        (items.length > 5 ? ` · và ${items.length - 5} SKU khác` : ''),
      referenceType: 'LOW_STOCK',
    });
    await this.log(
      s.shopId,
      'LOW_STOCK',
      'SUCCESS',
      `Đã gửi báo cáo ${items.length} SKU sắp hết hàng.`,
      'SKU',
      null,
      { items: items.slice(0, 30) },
      null,
    );
    return {
      done: items.length,
      skipped: 0,
      failed: 0,
      message: `Đã gửi báo cáo ${items.length} SKU sắp hết hàng.`,
    };
  }

  // ── Nhật ký ────────────────────────────────────────────────────────────

  private async log(
    shopId: number,
    rule: AutomationRule,
    status: AutomationLogStatus,
    message: string,
    refType: string | null,
    refId: number | null,
    details: Prisma.InputJsonValue | null,
    dedupeKey: string | null,
  ) {
    await this.prisma.automationLog.createMany({
      data: [
        {
          shopId,
          rule,
          status,
          message,
          refType,
          refId,
          details: details ?? Prisma.JsonNull,
          dedupeKey,
        },
      ],
      skipDuplicates: true,
    });
  }
}
