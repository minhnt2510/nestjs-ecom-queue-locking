import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { OrderStatus } from '../../../../generated/prisma/client.js';
import { JobRunnerService } from '../../../shared/jobs/job-runner.service.js';
import {
  DEFAULT_SLA,
  operationMetrics,
  orderSla,
  type ShopSla,
} from '../../../shared/orders/order-sla.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { lineAmount } from '../../../shared/utils/money.js';
import { DEFAULT_LOW_STOCK_THRESHOLD } from '../../../shared/inventory/inventory.service.js';
import { SHOP_RESPONSE_HOURS } from '../../logistics/returns/returns.core.js';
import { AiService } from '../ai/ai.service.js';
import { FinanceService } from '../../finance-analytics/finance/finance.service.js';
import { NotificationService } from '../../communication/notification/notification.service.js';
import type { AssistantChatDto } from './dto/seller-assistant.dto.js';
import {
  buildSuggestions,
  CONVERSION_MIN_VIEWS,
  daysOfStock,
  fallbackAnswer,
  parseDays,
  parseToolChoice,
  routeByKeywords,
  SAMPLE_QUESTIONS,
  SELLER_TOOLS,
  TOOL_CATALOG,
  type SellerTool,
  type StockSignal,
  type SuggestionInput,
  type ToolResult,
} from './seller-assistant.core.js';

const DAY = 86_400_000;
/** Cửa sổ quan sát tốc độ bán và lượt xem cho gợi ý (ngày) */
const SIGNAL_WINDOW_DAYS = 14;
/** Nhận định AI trên dashboard được dùng lại trong khoảng này để không gọi AI mỗi lần tải trang */
const DIGEST_TTL_MS = 30 * 60_000;
const NOT_SOLD: OrderStatus[] = ['CANCELLED', 'RETURNED'];

const ROUTER_PROMPT = [
  'Bạn là bộ định tuyến cho trợ lý của người bán trên sàn thương mại điện tử Vendaria.',
  'Chọn đúng MỘT công cụ tra cứu phù hợp nhất với câu hỏi cuối của người bán:',
  ...SELLER_TOOLS.map((t) => `- ${t}: ${TOOL_CATALOG[t]}`),
  'Nếu câu hỏi có nói kỳ thời gian, đổi ra số ngày (tối đa 90); không nói thì days là null.',
  'Chỉ trả về đúng một JSON, không giải thích: {"tool": "<tên công cụ>", "days": <số hoặc null>}',
].join('\n');

const ANSWER_PROMPT = [
  'Bạn là trợ lý phân tích dữ liệu cho người bán trên sàn Vendaria. Trả lời bằng tiếng Việt, ngắn gọn (tối đa 6 câu hoặc 6 gạch đầu dòng).',
  'CHỈ dùng số liệu trong trường "data". Không bịa số, không suy đoán điều không có trong dữ liệu. Tiền ghi dạng 1.250.000đ.',
  'Nếu dữ liệu cho thấy việc cần làm, nêu việc nên làm trước. Không hứa thực hiện thao tác: bạn chỉ đọc dữ liệu, người bán tự thao tác ở trang tương ứng.',
  'Nếu câu hỏi nằm ngoài phạm vi dữ liệu shop (doanh thu, đơn, sản phẩm, tồn kho, trả hàng, tài chính), nói rõ bạn chỉ hỗ trợ các chủ đề này.',
].join('\n');

const DIGEST_PROMPT = [
  'Bạn là trợ lý vận hành cho người bán trên sàn Vendaria. Dựa trên danh sách gợi ý đã được hệ thống tính sẵn,',
  'viết một nhận định 2–3 câu bằng tiếng Việt: việc nào làm trước và vì sao. Chỉ dùng thông tin được cung cấp, không thêm số liệu mới.',
].join(' ');

@Injectable()
export class SellerAssistantService implements OnModuleInit {
  private readonly logger = new Logger(SellerAssistantService.name);
  private readonly digestCache = new Map<
    number,
    { at: number; summary: string; model: string; key: string }
  >();

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly finance: FinanceService,
    private readonly notifications: NotificationService,
    private readonly jobs: JobRunnerService,
  ) {}

  onModuleInit() {
    // Mỗi ngày một lần: shop có việc gấp (mức HIGH) nhận một thông báo tổng hợp. Chỉ dùng luật, không gọi AI.
    this.jobs.registerRecurring('seller-assistant:daily-digest', DAY, () =>
      this.notifyDailyDigest(),
    );
  }

  // ───────────────────────── Hội thoại ─────────────────────────

  async chat(shopId: number, dto: AssistantChatDto) {
    const history = dto.messages.slice(-8);
    const question =
      [...history]
        .reverse()
        .find((m) => m.role === 'user')
        ?.content.trim() ?? '';
    const transcript = history
      .map((m) => `${m.role === 'user' ? 'Người bán' : 'Trợ lý'}: ${m.content}`)
      .join('\n');

    const routed = await this.ai.complete(ROUTER_PROMPT, transcript);
    const choice = parseToolChoice(routed.text);
    const tool: SellerTool = choice?.tool ?? routeByKeywords(question);
    const days = choice?.days ?? parseDays(question);
    const result = await this.runTool(shopId, tool, days);

    const answered = await this.ai.complete(
      ANSWER_PROMPT,
      JSON.stringify({
        conversation: transcript,
        question,
        tool,
        days,
        data: result.data,
      }),
    );
    const usedAi = !!answered.text.trim();
    return {
      reply: usedAi ? answered.text.trim() : fallbackAnswer(result),
      tool,
      days,
      links: result.links,
      usedAi,
      model: usedAi ? answered.model : 'rule-based',
    };
  }

  samples() {
    return { questions: SAMPLE_QUESTIONS };
  }

  private async runTool(
    shopId: number,
    tool: SellerTool,
    days: number,
  ): Promise<ToolResult> {
    switch (tool) {
      case 'overview':
        return this.overview(shopId, days);
      case 'orders_attention':
        return this.ordersAttention(shopId, days);
      case 'top_products':
        return this.topProducts(shopId, days);
      case 'inventory':
        return this.inventory(shopId, days);
      case 'returns':
        return this.returns(shopId, days);
      case 'finance':
        return this.financeTool(shopId, days);
    }
  }

  private async overview(shopId: number, days: number): Promise<ToolResult> {
    // Cùng cách tính với trang Phân tích (analytics.service): kỳ tính theo ngày (từ 0h của `days - 1` ngày trước),
    // doanh thu = tiền hàng của shop (đơn giá × số lượng), không gồm phí vận chuyển.
    const now = new Date();
    const today = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    );
    const since = new Date(today.getTime() - (days - 1) * DAY);
    const prevSince = new Date(since.getTime() - days * DAY);
    const base = { createdById: shopId, deletedAt: null };
    const select = {
      status: true,
      snapshots: { select: { price: true, quantity: true } },
    } as const;
    const [current, previous] = await Promise.all([
      this.prisma.order.findMany({
        where: { ...base, createdAt: { gte: since } },
        select,
        take: 10000,
      }),
      this.prisma.order.findMany({
        where: { ...base, createdAt: { gte: prevSince, lt: since } },
        select,
        take: 10000,
      }),
    ]);
    const merch = (o: (typeof current)[number]) =>
      o.snapshots.reduce((s, x) => s + x.price * x.quantity, 0);
    const byStatus: Record<string, number> = {};
    for (const o of current) byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
    const delivered = (rows: typeof current) =>
      rows
        .filter((o) => o.status === 'DELIVERED')
        .reduce((s, o) => s + merch(o), 0);
    const sold = (rows: typeof current) =>
      rows
        .filter((o) => !NOT_SOLD.includes(o.status))
        .reduce((s, o) => s + merch(o), 0);
    const orders = current.length;
    return {
      tool: 'overview',
      days,
      data: {
        orders,
        previousOrders: previous.length,
        byStatus,
        /** Giá trị các đơn chưa hủy/hoàn (kể cả đang giao) */
        orderValue: sold(current),
        previousOrderValue: sold(previous),
        deliveredRevenue: delivered(current),
        previousDeliveredRevenue: delivered(previous),
      },
      links: [
        { label: 'Phân tích bán hàng', to: '/seller/analytics' },
        { label: 'Đơn hàng', to: '/seller/orders' },
      ],
    };
  }

  private async shopSla(shopId: number): Promise<ShopSla> {
    const s = await this.prisma.shopSetting.findUnique({
      where: { sellerId: shopId },
      select: { confirmHours: true, handoverHours: true },
    });
    return s ?? DEFAULT_SLA;
  }

  private async slaCounts(shopId: number) {
    const [orders, sla] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          createdById: shopId,
          deletedAt: null,
          status: { in: ['PENDING_CONFIRMATION', 'PENDING_PICKUP'] },
        },
        select: {
          id: true,
          status: true,
          createdAt: true,
          history: { select: { newStatus: true, createdAt: true } },
        },
        orderBy: { createdAt: 'asc' },
        take: 500,
      }),
      this.shopSla(shopId),
    ]);
    const now = new Date();
    const rows = orders.map((o) => ({
      id: o.id,
      status: o.status,
      sla: orderSla(o, now, sla),
    }));
    const count = (kind: 'CONFIRM' | 'HANDOVER', state: 'SOON' | 'OVERDUE') =>
      rows.filter((r) => r.sla?.kind === kind && r.sla.state === state).length;
    return {
      rows,
      confirmOverdue: count('CONFIRM', 'OVERDUE'),
      confirmSoon: count('CONFIRM', 'SOON'),
      handoverOverdue: count('HANDOVER', 'OVERDUE'),
      handoverSoon: count('HANDOVER', 'SOON'),
    };
  }

  private async ordersAttention(
    shopId: number,
    days: number,
  ): Promise<ToolResult> {
    const c = await this.slaCounts(shopId);
    const urgent = c.rows
      .filter((r) => r.sla && r.sla.state !== 'OK')
      .sort((a, b) => a.sla!.deadline.getTime() - b.sla!.deadline.getTime())
      .slice(0, 8);
    return {
      tool: 'orders_attention',
      days,
      data: {
        pendingConfirmation: c.rows.filter(
          (r) => r.status === 'PENDING_CONFIRMATION',
        ).length,
        pendingPickup: c.rows.filter((r) => r.status === 'PENDING_PICKUP')
          .length,
        overdue: c.confirmOverdue + c.handoverOverdue,
        soon: c.confirmSoon + c.handoverSoon,
        urgentOrders: urgent.map((r) => ({
          orderId: r.id,
          status: r.status,
          deadline: r.sla!.deadline.toISOString(),
          state: r.sla!.state,
        })),
      },
      links: [
        {
          label: 'Đơn chờ xác nhận',
          to: '/seller/orders?status=PENDING_CONFIRMATION',
        },
        ...urgent
          .slice(0, 3)
          .map((r) => ({
            label: `Đơn #${r.id}`,
            to: `/seller/orders/${r.id}`,
          })),
      ],
    };
  }

  /** Số lượng bán theo SKU trong `days` ngày (đơn chưa hủy/hoàn) */
  private async soldBySku(shopId: number, days: number) {
    const rows = await this.prisma.productSKUSnapshot.findMany({
      where: {
        order: {
          createdById: shopId,
          deletedAt: null,
          status: { notIn: NOT_SOLD },
          createdAt: { gte: new Date(Date.now() - days * DAY) },
        },
      },
      select: {
        skuId: true,
        orderId: true,
        quantity: true,
        price: true,
        lineTotal: true,
        productName: true,
        skuValue: true,
        sku: { select: { productId: true } },
      },
      take: 20_000,
    });
    const map = new Map<
      number,
      {
        quantity: number;
        revenue: number;
        orders: Set<number>;
        name: string;
        productId: number;
      }
    >();
    for (const r of rows) {
      const cur = map.get(r.skuId) ?? {
        quantity: 0,
        revenue: 0,
        orders: new Set<number>(),
        name: `${r.productName} (${r.skuValue})`,
        productId: r.sku.productId,
      };
      cur.quantity += r.quantity;
      cur.revenue += lineAmount(r);
      cur.orders.add(r.orderId);
      map.set(r.skuId, cur);
    }
    return map;
  }

  private async topProducts(shopId: number, days: number): Promise<ToolResult> {
    const sold = await this.soldBySku(shopId, days);
    const items = [...sold.values()]
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 8)
      .map((s) => ({
        name: s.name,
        quantity: s.quantity,
        revenue: s.revenue,
        orders: s.orders.size,
        productId: s.productId,
      }));
    return {
      tool: 'top_products',
      days,
      data: { items, skusSold: sold.size },
      links: [
        { label: 'Phân tích bán hàng', to: '/seller/analytics' },
        ...items
          .slice(0, 2)
          .map((p) => ({
            label: p.name,
            to: `/seller/products/${p.productId}/edit`,
          })),
      ],
    };
  }

  private async stockSignals(shopId: number): Promise<StockSignal[]> {
    const [skus, sold] = await Promise.all([
      this.prisma.sKU.findMany({
        where: {
          deletedAt: null,
          product: { createdById: shopId, deletedAt: null },
        },
        select: {
          id: true,
          value: true,
          stock: true,
          lowStockThreshold: true,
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
        take: 5000,
      }),
      this.soldBySku(shopId, SIGNAL_WINDOW_DAYS),
    ]);
    return skus.map((k) => ({
      skuId: k.id,
      productId: k.productId,
      name: `${k.product.translations[0]?.name ?? `Sản phẩm #${k.productId}`} (${k.value})`,
      stock: k.stock,
      lowStockThreshold: k.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD,
      sold: sold.get(k.id)?.quantity ?? 0,
      windowDays: SIGNAL_WINDOW_DAYS,
    }));
  }

  private async inventory(shopId: number, days: number): Promise<ToolResult> {
    const signals = await this.stockSignals(shopId);
    const withDays = signals.map((s) => ({
      ...s,
      daysLeft: s.stock <= 0 ? 0 : daysOfStock(s),
    }));
    const out = withDays.filter((s) => s.stock <= 0);
    // "Sắp hết" theo đúng ngưỡng của SKU như trang Kho (mặc định 5), không theo số ngày bán còn lại
    const low = withDays.filter(
      (s) =>
        s.stock > 0 &&
        s.stock <= (s.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD),
    );
    const items = [
      ...out.filter((s) => s.sold > 0),
      ...low.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0)),
      ...out.filter((s) => s.sold === 0),
    ]
      .slice(0, 8)
      .map((s) => ({
        name: s.name,
        stock: s.stock,
        soldLast14Days: s.sold,
        daysLeft: s.daysLeft,
        productId: s.productId,
      }));
    return {
      tool: 'inventory',
      days,
      data: {
        totalSkus: signals.length,
        outOfStock: out.length,
        lowStock: low.length,
        items,
      },
      links: [{ label: 'Quản lý tồn kho', to: '/seller/inventory' }],
    };
  }

  private async returnCounts(shopId: number) {
    const open = await this.prisma.returnRequest.findMany({
      where: {
        shopId,
        status: {
          in: [
            'REQUESTED',
            'APPROVED',
            'SHIPPING_BACK',
            'RECEIVED',
            'DISPUTED',
          ],
        },
      },
      select: {
        id: true,
        orderId: true,
        status: true,
        createdAt: true,
        reason: true,
        refundAmount: true,
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });
    // Hạn shop phản hồi = lúc gửi yêu cầu + SHOP_RESPONSE_HOURS, như trang Trả hàng.
    // (deadlineAt là hạn trả hàng của người mua, không phải hạn của shop.)
    const respondBy = (r: { createdAt: Date }) =>
      new Date(r.createdAt.getTime() + SHOP_RESPONSE_HOURS * 3_600_000);
    const soon = Date.now() + DAY;
    const dueSoon = open.filter(
      (r) => r.status === 'REQUESTED' && respondBy(r).getTime() <= soon,
    );
    return { open, dueSoon, respondBy };
  }

  private async returns(shopId: number, days: number): Promise<ToolResult> {
    const { open, dueSoon, respondBy } = await this.returnCounts(shopId);
    return {
      tool: 'returns',
      days,
      data: {
        open: open.length,
        dueSoon: dueSoon.length,
        disputed: open.filter((r) => r.status === 'DISPUTED').length,
        items: open
          .slice(0, 8)
          .map((r) => ({
            returnId: r.id,
            orderId: r.orderId,
            status: r.status,
            reason: r.reason,
            refundAmount: r.refundAmount,
            shopRespondBy:
              r.status === 'REQUESTED' ? respondBy(r).toISOString() : null,
          })),
      },
      links: [{ label: 'Yêu cầu trả hàng', to: '/seller/returns' }],
    };
  }

  private async financeTool(shopId: number, days: number): Promise<ToolResult> {
    const s = await this.finance.summary(shopId);
    return {
      tool: 'finance',
      days,
      data: {
        balance: s.balance,
        available: s.available,
        held: s.held,
        heldOrders: s.heldOrders,
        nextReleaseAt: s.nextReleaseAt,
        pendingWithdrawal: s.pendingWithdrawal,
        payingWithdrawal: s.payingWithdrawal,
        minWithdrawal: s.minWithdrawal,
        totalRevenue: s.totalRevenue,
        totalWithdrawn: s.totalWithdrawn,
      },
      links: [{ label: 'Tài chính', to: '/seller/finance' }],
    };
  }

  // ───────────────────────── Gợi ý chủ động ─────────────────────────

  async suggestionInput(shopId: number): Promise<SuggestionInput> {
    const now = Date.now();
    const since = new Date(now - 30 * DAY);
    const prevSince = new Date(now - 60 * DAY);
    const metricsSelect = {
      status: true,
      createdAt: true,
      history: {
        select: {
          newStatus: true,
          createdAt: true,
          actorType: true,
          reason: true,
        },
      },
    } as const;
    const [sla, stocks, ret, cur, prev, sla2, views, sold] = await Promise.all([
      this.slaCounts(shopId),
      this.stockSignals(shopId),
      this.returnCounts(shopId),
      this.prisma.order.findMany({
        where: {
          createdById: shopId,
          deletedAt: null,
          createdAt: { gte: since },
        },
        select: metricsSelect,
        take: 5000,
      }),
      this.prisma.order.findMany({
        where: {
          createdById: shopId,
          deletedAt: null,
          createdAt: { gte: prevSince, lt: since },
        },
        select: metricsSelect,
        take: 5000,
      }),
      this.shopSla(shopId),
      this.prisma.productView.groupBy({
        by: ['productId'],
        where: {
          date: { gte: new Date(now - SIGNAL_WINDOW_DAYS * DAY) },
          product: { createdById: shopId, deletedAt: null },
        },
        _sum: { views: true },
      }),
      this.soldBySku(shopId, SIGNAL_WINDOW_DAYS),
    ]);
    const ordersByProduct = new Map<number, Set<number>>();
    for (const s of sold.values()) {
      const set = ordersByProduct.get(s.productId) ?? new Set<number>();
      s.orders.forEach((o) => set.add(o));
      ordersByProduct.set(s.productId, set);
    }
    const popular = views.filter(
      (v) => (v._sum.views ?? 0) >= CONVERSION_MIN_VIEWS,
    );
    const names = popular.length
      ? await this.prisma.productTranslation.findMany({
          where: {
            productId: { in: popular.map((v) => v.productId) },
            deletedAt: null,
          },
          select: { productId: true, name: true },
          distinct: ['productId'],
        })
      : [];
    return {
      confirmOverdue: sla.confirmOverdue,
      confirmSoon: sla.confirmSoon,
      handoverOverdue: sla.handoverOverdue,
      handoverSoon: sla.handoverSoon,
      stocks,
      openReturns: ret.open.length,
      returnsDueSoon: ret.dueSoon.length,
      cancelRate: operationMetrics(cur, sla2).shopCancelRate,
      previousCancelRate: operationMetrics(prev, sla2).shopCancelRate,
      conversions: popular.map((v) => ({
        productId: v.productId,
        name:
          names.find((n) => n.productId === v.productId)?.name ??
          `Sản phẩm #${v.productId}`,
        views: v._sum.views ?? 0,
        orders: ordersByProduct.get(v.productId)?.size ?? 0,
      })),
    };
  }

  /** Thẻ "Gợi ý hôm nay" trên trang chủ người bán: gợi ý theo luật + một nhận định ngắn do AI viết. */
  async digest(shopId: number) {
    const suggestions = buildSuggestions(await this.suggestionInput(shopId));
    if (!suggestions.length) {
      return {
        suggestions,
        summary:
          'Hiện chưa có việc gì cần ưu tiên: đơn hàng, tồn kho và trả hàng đều trong ngưỡng an toàn.',
        model: 'rule-based',
        generatedAt: new Date().toISOString(),
      };
    }
    const key = suggestions.map((s) => `${s.key}:${s.title}`).join('|');
    const cached = this.digestCache.get(shopId);
    if (
      cached &&
      cached.key === key &&
      Date.now() - cached.at < DIGEST_TTL_MS
    ) {
      return {
        suggestions,
        summary: cached.summary,
        model: cached.model,
        generatedAt: new Date(cached.at).toISOString(),
      };
    }
    const res = await this.ai.complete(
      DIGEST_PROMPT,
      JSON.stringify(
        suggestions.map(({ level, title, detail }) => ({
          level,
          title,
          detail,
        })),
      ),
    );
    const summary =
      res.text.trim() ||
      `Ưu tiên trước: ${suggestions[0].title.toLowerCase()}.`;
    const model = res.text.trim() ? res.model : 'rule-based';
    this.digestCache.set(shopId, { at: Date.now(), summary, model, key });
    return {
      suggestions,
      summary,
      model,
      generatedAt: new Date().toISOString(),
    };
  }

  async notifyDailyDigest() {
    const shops = await this.prisma.user.findMany({
      where: {
        role: { name: 'SELLER' },
        status: 'ACTIVE',
        deletedAt: null,
        parentSellerId: null,
      },
      select: { id: true },
      take: 2000,
    });
    let sent = 0;
    for (const shop of shops) {
      try {
        const urgent = buildSuggestions(
          await this.suggestionInput(shop.id),
        ).filter((s) => s.level === 'HIGH');
        if (!urgent.length) continue;
        await this.notifications.notifyShop(shop.id, {
          type: 'SYSTEM',
          title: 'Trợ lý: việc cần ưu tiên hôm nay',
          message: urgent.map((s) => s.title).join(' · '),
        });
        sent++;
      } catch (e) {
        this.logger.warn(
          `Gợi ý hằng ngày shop #${shop.id} lỗi: ${(e as Error).message}`,
        );
      }
    }
    if (sent) this.logger.log(`Đã gửi gợi ý hằng ngày cho ${sent} shop`);
  }
}
