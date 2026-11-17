/**
 * Đối soát tài chính cho admin (chỉ đọc). Hàm thuần để unit test; truy vấn nằm ở ReconciliationService.
 * Cùng các phép kiểm với scripts/reconcile-wallets.mjs, thêm phần thanh toán VNPAY và hoàn tiền.
 */

export type CheckSeverity = 'ERROR' | 'TODO';

export interface ReconcileItem {
  label: string;
  detail: string;
  /** Đường dẫn trong trang admin để xử lý (null nếu không có) */
  link: string | null;
}

export interface ReconcileCheck {
  key: string;
  title: string;
  description: string;
  /** ERROR: số liệu lệch, cần điều tra · TODO: việc đang chờ người xử lý, không phải lỗi */
  severity: CheckSeverity;
  count: number;
  /** Tổng tiền liên quan (đồng), null nếu không áp dụng */
  amount: number | null;
  items: ReconcileItem[];
}

/** Số dòng chi tiết tối đa mỗi phép kiểm trả về (đủ để admin bắt đầu điều tra). */
export const MAX_ITEMS = 20;

/** Ví đúng khi số dư = tổng bút toán = balanceAfter của bút toán mới nhất. Số truyền vào dạng chuỗi (BigInt). */
export function walletIssues(w: {
  balance: string;
  sum: string;
  last: string | null;
}): string[] {
  const issues: string[] = [];
  if (BigInt(w.balance) !== BigInt(w.sum))
    issues.push(`số dư ${fmt(w.balance)} ≠ tổng bút toán ${fmt(w.sum)}`);
  if (w.last !== null && BigInt(w.balance) !== BigInt(w.last))
    issues.push(
      `số dư ${fmt(w.balance)} ≠ số dư sau bút toán mới nhất ${fmt(w.last)}`,
    );
  return issues;
}

/** Giao dịch VNPAY khớp khi số tiền nhận = số tiền giao dịch = tổng các đơn con tạo ra từ nó. */
export function paymentIssues(p: {
  status: string;
  amount: number;
  receivedAmount: number | null;
  ordersTotal: number;
  orderCount: number;
}): string[] {
  const issues: string[] = [];
  if (p.receivedAmount !== null && p.receivedAmount !== p.amount)
    issues.push(`nhận ${fmt(p.receivedAmount)} ≠ cần thu ${fmt(p.amount)}`);
  // Tiền đến sau khi QR hết hạn không tạo đơn (chuyển thẳng sang chờ hoàn), nên chỉ PAID mới bắt buộc có đơn.
  if (p.orderCount === 0) {
    if (p.status === 'PAID') issues.push('đã nhận tiền nhưng không có đơn nào');
  } else if (p.ordersTotal !== p.amount) {
    issues.push(
      `tổng ${p.orderCount} đơn ${fmt(p.ordersTotal)} ≠ giao dịch ${fmt(p.amount)}`,
    );
  }
  return issues;
}

export function buildReport(checks: ReconcileCheck[], now = new Date()) {
  const errors = checks.filter((c) => c.severity === 'ERROR' && c.count > 0);
  const todos = checks.filter((c) => c.severity === 'TODO' && c.count > 0);
  return {
    generatedAt: now.toISOString(),
    ok: errors.length === 0,
    problems: errors.reduce((s, c) => s + c.count, 0),
    todos: todos.reduce((s, c) => s + c.count, 0),
    // Lỗi lên trước, rồi việc cần làm, cuối cùng các phép kiểm đã khớp
    checks: [...checks].sort((a, b) => rank(a) - rank(b)),
  };
}

function rank(c: ReconcileCheck) {
  if (c.count === 0) return 2;
  return c.severity === 'ERROR' ? 0 : 1;
}

function fmt(v: string | number) {
  return `${BigInt(v).toLocaleString('vi-VN')}đ`;
}
