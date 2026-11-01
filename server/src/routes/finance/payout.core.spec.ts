import {
  approvalError,
  batchStatusFor,
  buildPayoutCsv,
  MIN_WITHDRAWAL,
  normalizeAccountNumber,
  normalizeHolderName,
  withdrawalLedgerIssues,
  withdrawalRequestError,
} from './payout.core.js';

describe('chi trả cho người bán', () => {
  it('chuẩn hóa tên chủ tài khoản và số tài khoản', () => {
    expect(normalizeHolderName('  Hồ Gia  Phú ')).toBe('HO GIA PHU');
    expect(normalizeHolderName('Đặng Văn Đức')).toBe('DANG VAN DUC');
    expect(normalizeAccountNumber('0346 080.876')).toBe('0346080876');
    expect(normalizeAccountNumber('12345')).toBeNull();
    expect(normalizeAccountNumber('12a456789')).toBeNull();
  });

  it('tạo lệnh rút: tối thiểu, không vượt số dư trừ chờ duyệt và tạm giữ', () => {
    expect(withdrawalRequestError({ amount: MIN_WITHDRAWAL - 1, balance: 1_000_000, pending: 0, held: 0 })).toMatch(/tối thiểu/);
    expect(withdrawalRequestError({ amount: 500_000, balance: 1_000_000, pending: 300_000, held: 200_000 })).toBeNull();
    expect(withdrawalRequestError({ amount: 500_001, balance: 1_000_000, pending: 300_000, held: 200_000 })).toMatch(/vượt/);
    expect(withdrawalRequestError({ amount: 1.5, balance: 1_000_000, pending: 0, held: 0 })).toMatch(/không hợp lệ/);
  });

  it('duyệt lệnh: kiểm tra lại số dư và phần tạm giữ tại thời điểm duyệt', () => {
    expect(approvalError({ amount: 400_000, balance: 1_000_000, held: 600_000 })).toBeNull();
    expect(approvalError({ amount: 400_001, balance: 1_000_000, held: 600_000 })).toMatch(/tạm giữ/);
    expect(approvalError({ amount: 400_000, balance: 300_000, held: 0 })).toMatch(/không đủ/);
  });

  it('đợt chi chỉ xong khi không còn lệnh chờ chuyển', () => {
    expect(batchStatusFor(['PAID', 'APPROVED'])).toBe('PROCESSING');
    expect(batchStatusFor(['PAID', 'FAILED'])).toBe('COMPLETED');
  });

  it('CSV chỉ gồm lệnh chờ chuyển, giữ số 0 đầu, thoát dấu phẩy', () => {
    const csv = buildPayoutCsv([
      { id: 7, shopName: 'Shop A, B', bankName: 'MB Bank', bankAccount: '0346080876', bankHolder: 'HO GIA PHU', amount: 120_000, status: 'APPROVED' },
      { id: 8, shopName: 'Shop C', bankName: 'ACB', bankAccount: '123456', bankHolder: 'NGUYEN VAN A', amount: 90_000, status: 'PAID' },
    ]);
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.trim().split('\r\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Shop A, B"');
    expect(lines[1]).toContain('"=""0346080876"""');
    expect(lines[1]).toContain('VENDARIA RUT TIEN 7');
  });

  it('sổ ví khớp trạng thái lệnh rút', () => {
    const base = { id: 1, amount: 100_000, debited: 0, debitCount: 0, reversed: 0, reversalCount: 0 };
    expect(withdrawalLedgerIssues({ ...base, status: 'PENDING' })).toEqual([]);
    expect(withdrawalLedgerIssues({ ...base, status: 'PAID', debited: -100_000, debitCount: 1 })).toEqual([]);
    expect(withdrawalLedgerIssues({ ...base, status: 'FAILED', debited: -100_000, debitCount: 1, reversed: 100_000, reversalCount: 1 })).toEqual([]);
    expect(withdrawalLedgerIssues({ ...base, status: 'APPROVED' })).toHaveLength(1);
    expect(withdrawalLedgerIssues({ ...base, status: 'PAID', debited: -200_000, debitCount: 2 })).toHaveLength(1);
    expect(withdrawalLedgerIssues({ ...base, status: 'FAILED', debited: -100_000, debitCount: 1 })).toHaveLength(1);
    expect(withdrawalLedgerIssues({ ...base, status: 'REJECTED', debited: -100_000, debitCount: 1 })).toHaveLength(1);
  });
});
