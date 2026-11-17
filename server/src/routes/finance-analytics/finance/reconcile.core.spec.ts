import {
  buildReport,
  paymentIssues,
  walletIssues,
  type ReconcileCheck,
} from './reconcile.core.js';

describe('đối soát tài chính', () => {
  it('ví khớp khi số dư = tổng bút toán = số dư sau bút toán mới nhất', () => {
    expect(
      walletIssues({ balance: '950000', sum: '950000', last: '950000' }),
    ).toEqual([]);
    expect(walletIssues({ balance: '0', sum: '0', last: null })).toEqual([]);
  });

  it('ví lệch: báo cả hai kiểu lệch, không mất độ chính xác với số lớn', () => {
    const issues = walletIssues({
      balance: '9007199254740993',
      sum: '9007199254740992',
      last: '9007199254740992',
    });
    expect(issues.length).toBe(2);
  });

  it('VNPAY: tiền nhận, tiền giao dịch và tổng đơn con phải bằng nhau', () => {
    expect(
      paymentIssues({
        status: 'PAID',
        amount: 500_000,
        receivedAmount: 500_000,
        ordersTotal: 500_000,
        orderCount: 2,
      }),
    ).toEqual([]);
    expect(
      paymentIssues({
        status: 'PAID',
        amount: 500_000,
        receivedAmount: 500_000,
        ordersTotal: 480_000,
        orderCount: 2,
      }).length,
    ).toBe(1);
    expect(
      paymentIssues({
        status: 'PAID',
        amount: 500_000,
        receivedAmount: 500_000,
        ordersTotal: 0,
        orderCount: 0,
      }),
    ).toEqual(['đã nhận tiền nhưng không có đơn nào']);
    // Thanh toán đến sau khi hết hạn: không có đơn là đúng
    expect(
      paymentIssues({
        status: 'REFUND_REQUIRED',
        amount: 500_000,
        receivedAmount: 500_000,
        ordersTotal: 0,
        orderCount: 0,
      }),
    ).toEqual([]);
  });

  it('báo cáo: chỉ lỗi làm hỏng trạng thái, việc chờ xử lý thì không; lỗi xếp trước', () => {
    const check = (
      key: string,
      severity: 'ERROR' | 'TODO',
      count: number,
    ): ReconcileCheck => ({
      key,
      title: key,
      description: '',
      severity,
      count,
      amount: null,
      items: [],
    });
    const r = buildReport(
      [
        check('ok', 'ERROR', 0),
        check('todo', 'TODO', 3),
        check('bad', 'ERROR', 2),
      ],
      new Date('2026-10-24T00:00:00Z'),
    );
    expect(r.ok).toBe(false);
    expect(r.problems).toBe(2);
    expect(r.todos).toBe(3);
    expect(r.checks.map((c) => c.key)).toEqual(['bad', 'todo', 'ok']);
    expect(buildReport([check('todo', 'TODO', 3)]).ok).toBe(true);
  });
});
