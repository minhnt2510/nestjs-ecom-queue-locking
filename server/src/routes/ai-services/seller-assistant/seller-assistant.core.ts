/**
 * Trợ lý AI cho người bán: phần thuần (không truy vấn DB, không gọi AI) để unit test.
 *
 * Nguyên tắc: AI không truy vấn dữ liệu trực tiếp. Mỗi câu hỏi được ánh xạ vào MỘT công cụ tra cứu cố định
 * (chỉ đọc, đã lọc theo shop của người hỏi); AI chỉ chọn công cụ và diễn giải kết quả. Khi dịch vụ AI không
 * phản hồi, hệ thống chọn công cụ theo từ khóa và trả lời bằng mẫu dựng từ chính dữ liệu đó.
 */

export const SELLER_TOOLS = [
  'overview',
  'orders_attention',
  'top_products',
  'inventory',
  'returns',
  'finance',
] as const;
export type SellerTool = (typeof SELLER_TOOLS)[number];

export const TOOL_CATALOG: Record<SellerTool, string> = {
  overview:
    'Tổng quan kinh doanh trong kỳ: doanh thu, số đơn theo trạng thái, so với kỳ trước',
  orders_attention:
    'Đơn cần xử lý: chờ xác nhận, chờ bàn giao, đơn sắp/quá hạn xử lý',
  top_products: 'Sản phẩm bán chạy trong kỳ theo số lượng và doanh thu',
  inventory: 'Tồn kho: SKU hết hàng, sắp hết theo tốc độ bán',
  returns: 'Yêu cầu trả hàng/khiếu nại đang mở và hạn phản hồi',
  finance: 'Tài chính: số dư ví, tiền khả dụng, tạm giữ, lệnh rút',
};

export const DEFAULT_DAYS = 30;

/** Kỳ thống kê suy từ câu hỏi: hôm nay = 1, tuần = 7, tháng = 30, "N ngày". Mặc định 30, tối đa 90. */
export function parseDays(question: string): number {
  const q = question.toLowerCase();
  const n = /(\d{1,3})\s*ngày/.exec(q);
  if (n) return Math.min(90, Math.max(1, Number(n[1])));
  if (/hôm nay|today/.test(q)) return 1;
  if (/hôm qua/.test(q)) return 2;
  if (/tuần/.test(q)) return 7;
  if (/quý/.test(q)) return 90;
  return DEFAULT_DAYS;
}

const KEYWORDS: Array<[SellerTool, RegExp]> = [
  ['returns', /trả hàng|hoàn hàng|khiếu nại|tranh chấp|đổi trả/],
  ['inventory', /tồn kho|hết hàng|sắp hết|kho|nhập hàng|stock/],
  ['finance', /số dư|ví|rút tiền|rút|tạm giữ|tài chính|thanh toán cho shop/],
  [
    'orders_attention',
    /đơn.*(chờ|cần|trễ|quá hạn|sắp hết hạn|xử lý|xác nhận|bàn giao)|xác nhận đơn|giao hàng chậm/,
  ],
  ['top_products', /bán chạy|bán nhiều|sản phẩm nào|top|hot/],
  [
    'overview',
    /doanh thu|doanh số|tổng quan|bao nhiêu đơn|kết quả kinh doanh|tình hình/,
  ],
];

/** Chọn công cụ theo từ khóa (dùng khi AI không phản hồi hoặc trả JSON sai). */
export function routeByKeywords(question: string): SellerTool {
  const q = question.toLowerCase();
  for (const [tool, re] of KEYWORDS) if (re.test(q)) return tool;
  return 'overview';
}

/**
 * Đọc lựa chọn công cụ AI trả về. Chỉ nhận JSON có tool nằm trong danh sách cho phép; sai định dạng thì null
 * để rơi về chọn theo từ khóa (AI không thể tự đặt ra công cụ hay tham số ngoài phạm vi).
 */
export function parseToolChoice(
  text: string,
): { tool: SellerTool; days: number | null } | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    const raw = JSON.parse(m[0]) as { tool?: unknown; days?: unknown };
    if (
      typeof raw.tool !== 'string' ||
      !(SELLER_TOOLS as readonly string[]).includes(raw.tool)
    )
      return null;
    const days =
      typeof raw.days === 'number' && Number.isFinite(raw.days)
        ? Math.min(90, Math.max(1, Math.round(raw.days)))
        : null;
    return { tool: raw.tool as SellerTool, days };
  } catch {
    return null;
  }
}

// ───────────────────────── Gợi ý chủ động ─────────────────────────

export type SuggestionLevel = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Suggestion {
  key: string;
  level: SuggestionLevel;
  title: string;
  detail: string;
  link: string;
}

export interface StockSignal {
  skuId: number;
  productId: number;
  name: string;
  stock: number;
  /** Ngưỡng "sắp hết" của SKU (như trang Kho) */
  lowStockThreshold?: number;
  /** Số lượng bán trong cửa sổ quan sát */
  sold: number;
  windowDays: number;
}

export interface SuggestionInput {
  confirmOverdue: number;
  confirmSoon: number;
  handoverOverdue: number;
  handoverSoon: number;
  stocks: StockSignal[];
  openReturns: number;
  returnsDueSoon: number;
  cancelRate: number;
  previousCancelRate: number;
}

/** Số ngày còn bán được với tốc độ hiện tại; null nếu chưa bán được gì trong cửa sổ. */
export function daysOfStock(
  s: Pick<StockSignal, 'stock' | 'sold' | 'windowDays'>,
): number | null {
  if (s.sold <= 0) return null;
  return Math.floor(s.stock / (s.sold / s.windowDays));
}

const RANK: Record<SuggestionLevel, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 };

/**
 * Sinh gợi ý từ số liệu đã tính sẵn. Số liệu và mức ưu tiên do luật quyết định (giải thích được),
 * AI chỉ viết lời nhận định chung ở bước sau.
 */
export function buildSuggestions(i: SuggestionInput): Suggestion[] {
  const out: Suggestion[] = [];
  if (i.confirmOverdue > 0) {
    out.push({
      key: 'confirm-overdue',
      level: 'HIGH',
      title: `${i.confirmOverdue} đơn đã quá hạn xác nhận`,
      detail:
        'Đơn quá hạn có thể bị hệ thống tự hủy và làm giảm điểm vận hành của shop. Xác nhận hoặc hủy kèm lý do ngay.',
      link: '/seller/orders?status=PENDING_CONFIRMATION',
    });
  }
  if (i.handoverOverdue > 0) {
    out.push({
      key: 'handover-overdue',
      level: 'HIGH',
      title: `${i.handoverOverdue} đơn đã quá hạn bàn giao vận chuyển`,
      detail:
        'Đơn đã xác nhận nhưng chưa bàn giao cho hãng vận chuyển đúng hạn. Kiểm tra vận đơn và đóng gói.',
      link: '/seller/orders?status=PENDING_PICKUP',
    });
  }
  const soon = i.confirmSoon + i.handoverSoon;
  if (soon > 0) {
    out.push({
      key: 'sla-soon',
      level: 'MEDIUM',
      title: `${soon} đơn sắp đến hạn xử lý`,
      detail: `${i.confirmSoon} đơn sắp hết hạn xác nhận, ${i.handoverSoon} đơn sắp hết hạn bàn giao.`,
      link: '/seller/orders',
    });
  }
  if (i.returnsDueSoon > 0) {
    out.push({
      key: 'returns-due',
      level: 'HIGH',
      title: `${i.returnsDueSoon} yêu cầu trả hàng sắp hết hạn phản hồi`,
      detail:
        'Quá hạn phản hồi thì người mua được khiếu nại lên sàn. Xem minh chứng và trả lời người mua.',
      link: '/seller/returns',
    });
  } else if (i.openReturns > 0) {
    out.push({
      key: 'returns-open',
      level: 'MEDIUM',
      title: `${i.openReturns} yêu cầu trả hàng đang mở`,
      detail: 'Theo dõi các yêu cầu trả hàng để hoàn tất đúng hạn.',
      link: '/seller/returns',
    });
  }

  const outOfStock = i.stocks.filter((s) => s.stock <= 0 && s.sold > 0);
  const runningLow = i.stocks
    .filter((s) => s.stock > 0)
    .map((s) => ({ s, days: daysOfStock(s) }))
    .filter(
      (x): x is { s: StockSignal; days: number } =>
        x.days !== null && x.days <= 7,
    )
    .sort((a, b) => a.days - b.days);
  if (outOfStock.length) {
    out.push({
      key: 'out-of-stock',
      level: 'HIGH',
      title: `${outOfStock.length} SKU đang bán chạy đã hết hàng`,
      detail: `Ví dụ: ${outOfStock
        .slice(0, 3)
        .map((s) => s.name)
        .join(', ')}. Nhập thêm hàng để không mất đơn.`,
      link: '/seller/inventory',
    });
  }
  if (runningLow.length) {
    const first = runningLow[0];
    out.push({
      key: 'running-low',
      level: first.days <= 3 ? 'HIGH' : 'MEDIUM',
      title: `${runningLow.length} SKU sắp hết hàng theo tốc độ bán`,
      detail: `${first.s.name} còn ${first.s.stock} sản phẩm, đủ bán khoảng ${first.days} ngày.`,
      link: '/seller/inventory',
    });
  }

  if (i.cancelRate >= 5 && i.cancelRate > i.previousCancelRate) {
    out.push({
      key: 'cancel-rate',
      level: 'MEDIUM',
      title: `Tỷ lệ hủy đơn do shop tăng lên ${i.cancelRate}%`,
      detail: `Kỳ trước ${i.previousCancelRate}%. Kiểm tra tồn kho thực tế và thời gian xác nhận đơn.`,
      link: '/seller/performance',
    });
  }

  return out.sort((a, b) => RANK[a.level] - RANK[b.level]);
}

// ───────────────────────── Trả lời dự phòng ─────────────────────────

const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

export interface ToolResult {
  tool: SellerTool;
  days: number;
  data: Record<string, unknown>;
  links: Array<{ label: string; to: string }>;
}

/** Câu trả lời dựng từ dữ liệu khi không gọi được AI: ngắn, đủ số liệu chính. */
export function fallbackAnswer(r: ToolResult): string {
  const d = r.data as Record<string, any>;
  switch (r.tool) {
    case 'overview':
      return `Trong ${r.days} ngày qua shop có ${d.orders} đơn, doanh thu đơn đã giao ${vnd(d.deliveredRevenue)} (kỳ trước ${vnd(d.previousDeliveredRevenue)}). Đang chờ xác nhận ${d.byStatus?.PENDING_CONFIRMATION ?? 0} đơn, đã hủy ${d.byStatus?.CANCELLED ?? 0} đơn.`;
    case 'orders_attention':
      return `Có ${d.pendingConfirmation} đơn chờ xác nhận và ${d.pendingPickup} đơn chờ bàn giao; ${d.overdue} đơn đã quá hạn, ${d.soon} đơn sắp đến hạn.`;
    case 'top_products': {
      const items =
        (d.items as Array<{
          name: string;
          quantity: number;
          revenue: number;
        }>) ?? [];
      if (!items.length)
        return `Chưa có sản phẩm nào bán được trong ${r.days} ngày qua.`;
      return (
        `Bán chạy nhất ${r.days} ngày qua: ` +
        items
          .slice(0, 5)
          .map(
            (p, i) =>
              `${i + 1}. ${p.name} (${p.quantity} sp, ${vnd(p.revenue)})`,
          )
          .join('; ') +
        '.'
      );
    }
    case 'inventory':
      return (
        `Có ${d.outOfStock} SKU hết hàng và ${d.lowStock} SKU sắp hết.` +
        ((
          d.items as Array<{
            name: string;
            stock: number;
            daysLeft: number | null;
          }>
        )?.length
          ? ' Cần chú ý: ' +
            (
              d.items as Array<{
                name: string;
                stock: number;
                daysLeft: number | null;
              }>
            )
              .slice(0, 5)
              .map(
                (s) =>
                  `${s.name} (còn ${s.stock}${s.daysLeft !== null ? `, ~${s.daysLeft} ngày` : ''})`,
              )
              .join('; ') +
            '.'
          : '')
      );
    case 'returns':
      return `Đang có ${d.open} yêu cầu trả hàng mở, trong đó ${d.dueSoon} yêu cầu sắp hết hạn phản hồi và ${d.disputed} yêu cầu đang khiếu nại lên sàn.`;
    case 'finance':
      return `Số dư ví ${vnd(d.balance)}, có thể rút ${vnd(d.available)}, đang tạm giữ ${vnd(d.held)} trong thời hạn đổi trả. Lệnh rút chờ duyệt ${vnd(d.pendingWithdrawal)}, đã duyệt chờ chuyển ${vnd(d.payingWithdrawal)}.`;
  }
}

/** Gợi ý câu hỏi mẫu hiển thị trong khung chat. */
export const SAMPLE_QUESTIONS = [
  'Doanh thu 7 ngày qua thế nào?',
  'Đơn nào cần xử lý gấp?',
  'Sản phẩm nào bán chạy nhất tháng này?',
  'SKU nào sắp hết hàng?',
  'Có yêu cầu trả hàng nào cần trả lời không?',
  'Tôi có thể rút bao nhiêu tiền?',
];
