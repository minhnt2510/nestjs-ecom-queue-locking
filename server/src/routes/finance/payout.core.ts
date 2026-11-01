/**
 * Chi trả cho người bán: hàm thuần để unit test; truy vấn và ghi sổ nằm ở FinanceService.
 *
 * Vòng đời lệnh rút: PENDING (chờ duyệt) → APPROVED (đã duyệt, đã trừ ví, chờ chuyển tiền)
 *   → PAID (đã chuyển, có mã giao dịch ngân hàng) | FAILED (chuyển lỗi, tiền được trả lại ví).
 * PENDING cũng có thể → REJECTED (không trừ ví).
 */

/** Số tiền tối thiểu cho một lệnh rút (đồng): tránh lệnh lẻ làm tăng số lần chuyển khoản. */
export const MIN_WITHDRAWAL = 50_000;

/** Lệnh đã duyệt quá ngần này ngày mà chưa chi thì trang đối soát nhắc admin. */
export const PAYOUT_OVERDUE_DAYS = 3;

/** Số lệnh tối đa trong một đợt chi (khớp giới hạn file chuyển khoản hàng loạt thông dụng). */
export const MAX_BATCH_ITEMS = 200;

export type WithdrawalStatusName = 'PENDING' | 'APPROVED' | 'PAID' | 'FAILED' | 'REJECTED';

/** Bỏ dấu tiếng Việt, viết hoa, gộp khoảng trắng: tên chủ tài khoản ngân hàng luôn ở dạng này. */
export function normalizeHolderName(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toUpperCase()
    .replace(/[^A-Z ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Số tài khoản: bỏ khoảng trắng/dấu chấm/gạch, chỉ nhận 6–19 chữ số. Trả null nếu không hợp lệ. */
export function normalizeAccountNumber(raw: string): string | null {
  const digits = raw.replace(/[\s.-]/g, '');
  return /^\d{6,19}$/.test(digits) ? digits : null;
}

/** Lý do không cho tạo lệnh rút, hoặc null nếu được phép. Số tiền là đồng. */
export function withdrawalRequestError(p: { amount: number; balance: number; pending: number; held: number }): string | null {
  if (!Number.isSafeInteger(p.amount) || p.amount <= 0) return 'Số tiền rút không hợp lệ';
  if (p.amount < MIN_WITHDRAWAL) return `Số tiền rút tối thiểu là ${MIN_WITHDRAWAL.toLocaleString('vi-VN')}đ`;
  const available = p.balance - p.pending - p.held;
  if (p.amount > available) return `Số tiền rút vượt số dư khả dụng ${Math.max(0, available).toLocaleString('vi-VN')}đ`;
  return null;
}

/**
 * Kiểm tra lại lúc admin duyệt: từ lúc gửi yêu cầu tới lúc duyệt có thể có đơn bị trả hàng làm ví giảm
 * hoặc phần tạm giữ tăng. Lệnh đang duyệt không tính vào pending (chính nó).
 */
export function approvalError(p: { amount: number; balance: number; held: number }): string | null {
  if (p.amount > p.balance) return 'Số dư ví không đủ để duyệt lệnh rút này';
  if (p.amount > p.balance - p.held) {
    return `Lệnh rút vượt phần khả dụng: ${p.held.toLocaleString('vi-VN')}đ doanh thu đang tạm giữ trong thời hạn đổi trả`;
  }
  return null;
}

/** Nội dung chuyển khoản cho lệnh rút, để shop đối chiếu với sao kê. */
export function payoutTransferContent(withdrawalId: number): string {
  return `VENDARIA RUT TIEN ${withdrawalId}`;
}

/** Đợt chi xong khi không còn lệnh nào ở trạng thái chờ chuyển (APPROVED). */
export function batchStatusFor(itemStatuses: WithdrawalStatusName[]): 'PROCESSING' | 'COMPLETED' {
  return itemStatuses.some((s) => s === 'APPROVED') ? 'PROCESSING' : 'COMPLETED';
}

export interface PayoutCsvRow {
  id: number;
  shopName: string;
  bankName: string;
  bankAccount: string;
  bankHolder: string;
  amount: number;
  status: WithdrawalStatusName;
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * File CSV danh sách chuyển khoản của một đợt chi: chỉ gồm lệnh còn chờ chuyển (APPROVED).
 * Có BOM UTF-8 để Excel hiển thị đúng tiếng Việt; số tài khoản ghi dạng ="..." để Excel không bỏ số 0 đầu.
 */
export function buildPayoutCsv(rows: PayoutCsvRow[]): string {
  const header = ['STT', 'Ma lenh', 'Shop', 'Ngan hang', 'So tai khoan', 'Chu tai khoan', 'So tien', 'Noi dung'];
  const lines = rows
    .filter((r) => r.status === 'APPROVED')
    .map((r, i) =>
      [i + 1, r.id, r.shopName, r.bankName, `="${r.bankAccount}"`, r.bankHolder, r.amount, payoutTransferContent(r.id)]
        .map(csvCell)
        .join(','),
    );
  return '﻿' + [header.join(','), ...lines].join('\r\n') + '\r\n';
}

export interface WithdrawalLedgerInput {
  id: number;
  status: WithdrawalStatusName;
  amount: number;
  /** Tổng các bút toán WITHDRAW (âm) tham chiếu lệnh này */
  debited: number;
  debitCount: number;
  /** Tổng các bút toán WITHDRAW_REVERSAL (dương) tham chiếu lệnh này */
  reversed: number;
  reversalCount: number;
}

/**
 * Sổ ví phải khớp trạng thái lệnh rút: chưa duyệt/từ chối thì chưa trừ; đã duyệt/đã chi thì trừ đúng một lần
 * đúng số tiền; chi lỗi thì đã trừ một lần và đã trả lại đúng một lần.
 */
export function withdrawalLedgerIssues(w: WithdrawalLedgerInput): string[] {
  const issues: string[] = [];
  const mustDebit = w.status === 'APPROVED' || w.status === 'PAID' || w.status === 'FAILED';
  const mustReverse = w.status === 'FAILED';
  if (mustDebit) {
    if (w.debitCount !== 1) issues.push(`trừ ví ${w.debitCount} lần (cần 1)`);
    else if (-w.debited !== w.amount) issues.push(`trừ ví ${(-w.debited).toLocaleString('vi-VN')}đ ≠ lệnh rút ${w.amount.toLocaleString('vi-VN')}đ`);
  } else if (w.debitCount > 0) {
    issues.push(`lệnh ${w.status} nhưng đã trừ ví`);
  }
  if (mustReverse) {
    if (w.reversalCount !== 1) issues.push(`trả lại ví ${w.reversalCount} lần (cần 1)`);
    else if (w.reversed !== w.amount) issues.push(`trả lại ví ${w.reversed.toLocaleString('vi-VN')}đ ≠ lệnh rút ${w.amount.toLocaleString('vi-VN')}đ`);
  } else if (w.reversalCount > 0) {
    issues.push(`lệnh ${w.status} nhưng có bút toán trả lại ví`);
  }
  return issues;
}
