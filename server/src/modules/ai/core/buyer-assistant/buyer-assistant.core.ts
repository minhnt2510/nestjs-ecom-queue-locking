/**
 * Trợ lý AI cho người mua: phần thuần (không truy vấn DB, không gọi AI) để unit test.
 *
 * Cùng nguyên tắc với trợ lý người bán: AI không truy vấn dữ liệu trực tiếp. Câu hỏi được ánh xạ vào MỘT công cụ
 * tra cứu chỉ đọc, đã lọc theo tài khoản người hỏi (không đọc được đơn của người khác); AI chọn công cụ và diễn giải.
 * AI lỗi thì chọn công cụ theo từ khóa và trả lời bằng mẫu dựng từ dữ liệu.
 */

export const BUYER_TOOLS = [
  'products',
  'my_orders',
  'order_status',
  'my_returns',
  'policy',
] as const;
export type BuyerTool = (typeof BUYER_TOOLS)[number];

export const BUYER_TOOL_CATALOG: Record<BuyerTool, string> = {
  products:
    'Tìm và tư vấn sản phẩm, so sánh giá, voucher (mặc định cho mọi câu hỏi mua sắm)',
  my_orders: 'Danh sách đơn hàng gần đây của chính người hỏi và trạng thái',
  order_status: 'Trạng thái, hành trình giao hàng của MỘT đơn cụ thể có mã số',
  my_returns: 'Yêu cầu trả hàng / hoàn tiền của chính người hỏi',
  policy:
    'Chính sách của sàn: đổi trả, hoàn tiền, thanh toán, giao hàng, giữ hàng khi thanh toán online',
};

/** Mã đơn trong câu hỏi: "đơn #123", "đơn 123", "mã đơn 123", "#123". */
export function extractOrderId(question: string): number | null {
  const m =
    /(?:đơn(?:\s*hàng)?\s*(?:số|mã)?\s*#?|mã\s*đơn\s*#?|#)\s*(\d{1,9})\b/i.exec(
      question,
    );
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

const KEYWORDS: Array<[BuyerTool, RegExp]> = [
  [
    'my_returns',
    /(yêu cầu|đơn)\s*(trả hàng|hoàn tiền)|trả hàng của (tôi|mình|em)|hoàn tiền (của tôi|chưa|tới đâu|đến đâu)|khiếu nại của/,
  ],
  [
    'policy',
    /chính sách|đổi trả|bao (lâu|nhiêu ngày)|mấy ngày|được trả|phí (ship|vận chuyển)|thanh toán (như thế nào|bằng gì|ra sao)|cod|vnpay|vietqr|chuyển khoản|giữ hàng|bảo hành/,
  ],
  [
    'my_orders',
    /đơn( hàng)? (của tôi|của mình|của em|gần đây|đã đặt)|đơn hàng nào|tôi đã (đặt|mua)|lịch sử (mua|đơn)|đang giao|bao giờ (tới|đến|giao)/,
  ],
];

/** Chọn công cụ theo từ khóa (dùng khi AI không phản hồi hoặc trả JSON sai). */
export function routeByKeywords(question: string): BuyerTool {
  const q = question.toLowerCase();
  if (extractOrderId(q) !== null) return 'order_status';
  for (const [tool, re] of KEYWORDS) if (re.test(q)) return tool;
  return 'products';
}

/** Đọc lựa chọn AI trả về; chỉ nhận tool trong danh sách cho phép, sai định dạng thì null. */
export function parseToolChoice(
  text: string,
): { tool: BuyerTool; orderId: number | null } | null {
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) return null;
  try {
    const raw = JSON.parse(m[0]) as { tool?: unknown; orderId?: unknown };
    if (
      typeof raw.tool !== 'string' ||
      !(BUYER_TOOLS as readonly string[]).includes(raw.tool)
    )
      return null;
    const id =
      typeof raw.orderId === 'number'
        ? raw.orderId
        : typeof raw.orderId === 'string'
          ? Number(raw.orderId)
          : NaN;
    return {
      tool: raw.tool as BuyerTool,
      orderId: Number.isSafeInteger(id) && id > 0 ? id : null,
    };
  } catch {
    return null;
  }
}

export const ORDER_STATUS_LABEL: Record<string, string> = {
  PENDING_CONFIRMATION: 'Chờ shop xác nhận',
  PENDING_PICKUP: 'Chờ lấy hàng',
  PENDING_DELIVERY: 'Đang giao',
  DELIVERED: 'Đã giao',
  RETURNED: 'Đã trả hàng',
  CANCELLED: 'Đã hủy',
  DELIVERY_FAILED: 'Giao không thành công',
};

export const RETURN_STATUS_LABEL: Record<string, string> = {
  REQUESTED: 'Chờ shop phản hồi',
  APPROVED: 'Shop đồng ý, chờ bạn gửi hàng',
  REJECTED: 'Shop từ chối',
  SHIPPING_BACK: 'Đang gửi hàng về shop',
  RECEIVED: 'Shop đã nhận hàng',
  REFUNDED: 'Đã ghi nhận hoàn tiền',
  DISPUTED: 'Đang chờ sàn phân xử',
  CANCELLED: 'Đã hủy yêu cầu',
};

/** Các quy định cố định của sàn, lấy từ hằng số trong code (không để AI tự nghĩ ra chính sách). */
export function policyFacts(
  returnWindowDays: number,
  shopResponseHours: number,
) {
  return [
    `Được yêu cầu trả hàng trong ${returnWindowDays} ngày kể từ khi đơn được giao, kèm ảnh hoặc video minh chứng.`,
    `Shop phản hồi yêu cầu trả hàng trong ${shopResponseHours} giờ; quá hạn hoặc bị từ chối, bạn có thể khiếu nại để sàn phân xử.`,
    'Báo "chưa nhận được hàng" với đơn đã giao: được hoàn cả tiền hàng và phí vận chuyển, không cần gửi trả.',
    'Thanh toán: COD (trả tiền khi nhận hàng), cổng VNPAY hoặc chuyển khoản ngân hàng bằng mã VietQR (hệ thống tự xác nhận khi tiền vào).',
    'Thanh toán trực tuyến giữ hàng 15 phút; quá thời gian chưa thanh toán, giao dịch tự hủy và hàng được trả lại kho.',
    'Đơn có sản phẩm của nhiều shop được tách thành các đơn con; hủy hoặc hoàn tiền tính riêng theo từng đơn con.',
  ];
}

export const BUYER_SAMPLE_QUESTIONS = [
  'Gợi ý quà tặng dưới 500k',
  'Đơn hàng gần đây của tôi thế nào?',
  'Chính sách đổi trả bao nhiêu ngày?',
  'Yêu cầu trả hàng của tôi tới đâu rồi?',
];

const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;

export interface BuyerToolResult {
  tool: BuyerTool;
  data: Record<string, unknown>;
  links: Array<{ label: string; to: string }>;
}

/** Câu trả lời dự phòng dựng từ dữ liệu khi AI không phản hồi. */
export function fallbackAnswer(r: BuyerToolResult): string {
  const d = r.data as Record<string, any>;
  switch (r.tool) {
    case 'my_orders': {
      const orders = (d.orders ?? []) as Array<{
        id: number;
        status: string;
        total: number;
        shop: string;
      }>;
      if (!orders.length) return 'Bạn chưa có đơn hàng nào.';
      return [
        'Các đơn gần đây của bạn:',
        ...orders.map(
          (o) =>
            `• Đơn #${o.id} (${o.shop}): ${ORDER_STATUS_LABEL[o.status] ?? o.status}, ${vnd(o.total)}`,
        ),
      ].join('\n');
    }
    case 'order_status': {
      if (!d.found)
        return d.orderId
          ? `Không tìm thấy đơn #${d.orderId} trong tài khoản của bạn.`
          : 'Bạn cho mình mã đơn (ví dụ "đơn #123") để tra cứu nhé.';
      const lines = [
        `Đơn #${d.id}: ${ORDER_STATUS_LABEL[d.status] ?? d.status}, tổng ${vnd(d.total)}.`,
      ];
      if (d.trackingCode) lines.push(`Mã vận đơn ${d.trackingCode}.`);
      if (d.lastUpdate) lines.push(`Cập nhật gần nhất: ${d.lastUpdate}.`);
      return lines.join(' ');
    }
    case 'my_returns': {
      const items = (d.returns ?? []) as Array<{
        id: number;
        orderId: number;
        status: string;
        refundAmount: number;
      }>;
      if (!items.length) return 'Bạn chưa có yêu cầu trả hàng nào.';
      return [
        'Yêu cầu trả hàng của bạn:',
        ...items.map(
          (x) =>
            `• Đơn #${x.orderId}: ${RETURN_STATUS_LABEL[x.status] ?? x.status}, hoàn ${vnd(x.refundAmount)}`,
        ),
      ].join('\n');
    }
    case 'policy':
      return ((d.facts ?? []) as string[]).map((f) => `• ${f}`).join('\n');
    default:
      return '';
  }
}

/** Hành động trợ lý đề xuất; người mua phải bấm xác nhận trên giao diện mới thực hiện. */
export type BuyerAction =
  | { type: 'add_to_cart'; productId: number; skuId: number; name: string; skuLabel: string; price: number; image: string | null }
  | { type: 'save_voucher'; code: string; discount: string; description: string }
  | { type: 'compare'; productIds: number[] };

/** Câu hỏi có ý muốn thêm vào giỏ / lấy mã giảm giá / so sánh không (đã bỏ dấu). */
export function detectActionIntent(foldedQuestion: string) {
  const q = ` ${foldedQuestion} `;
  return {
    cart: /(them|bo|cho) (vao |vo )?gio| mua (luon|ngay|cai|giup)| dat (mua|luon|hang)|lay (luon|cho)/.test(q),
    voucher: /voucher|ma giam|ma khuyen mai|giam gia|coupon|ma uu dai/.test(q),
    compare: /so sanh|khac nhau|nen chon|cai nao tot|loai nao tot/.test(q),
  };
}
