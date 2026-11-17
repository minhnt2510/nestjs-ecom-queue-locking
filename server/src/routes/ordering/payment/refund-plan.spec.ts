import { intentStateAfterRefunds, orderRefundAmount } from './refund-plan.js';

describe('hoàn tiền VNPAY theo đơn con', () => {
  it('chỉ hoàn phần của đơn, trừ phần đã hoàn trước đó', () => {
    expect(orderRefundAmount(250_000, 0)).toBe(250_000);
    expect(orderRefundAmount(250_000, 100_000)).toBe(150_000);
    expect(orderRefundAmount(250_000, 300_000)).toBe(0);
  });

  it('hủy 1 trong 2 đơn: hoàn xong thì giao dịch quay về PAID, không thành REFUNDED', () => {
    expect(
      intentStateAfterRefunds({
        orderIds: [11, 12],
        fullyRefundedOrderIds: [11],
        pendingCount: 0,
      }),
    ).toBe('PAID');
  });

  it('cả hai đơn đều hoàn xong → REFUNDED', () => {
    expect(
      intentStateAfterRefunds({
        orderIds: [11, 12],
        fullyRefundedOrderIds: [12, 11],
        pendingCount: 0,
      }),
    ).toBe('REFUNDED');
  });

  it('còn khoản chờ hoàn → vẫn REFUND_REQUIRED', () => {
    expect(
      intentStateAfterRefunds({
        orderIds: [11, 12],
        fullyRefundedOrderIds: [11],
        pendingCount: 1,
      }),
    ).toBe('REFUND_REQUIRED');
  });

  it('thanh toán đến sau khi hết hạn (không có đơn) → hoàn cả giao dịch', () => {
    expect(
      intentStateAfterRefunds({
        orderIds: [],
        fullyRefundedOrderIds: [],
        pendingCount: 0,
      }),
    ).toBe('REFUNDED');
  });
});
