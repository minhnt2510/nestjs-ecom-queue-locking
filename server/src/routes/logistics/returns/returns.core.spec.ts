import {
  buildReturnLines,
  canMove,
  canShopDispute,
  isNoGoodsReason,
  notReceivedRequest,
  withinWindow,
} from './returns.core.js';

const snaps = [
  { id: 1, skuId: 11, quantity: 3, price: 99_999.5 },
  { id: 2, skuId: 12, quantity: 1, price: 50_000 },
];

describe('buildReturnLines', () => {
  it('tính tiền hoàn theo giá snapshot', () => {
    const r = buildReturnLines(
      snaps,
      [{ snapshotId: 1, quantity: 2 }],
      new Map(),
      1_000_000,
    );
    expect(r.errors).toEqual([]);
    expect(r.lines).toEqual([
      { snapshotId: 1, skuId: 11, quantity: 2, refund: 199_999 },
    ]);
    expect(r.total).toBe(199_999);
  });
  it('chặn trả vượt số lượng, kể cả phần đã nằm ở yêu cầu khác', () => {
    expect(
      buildReturnLines(snaps, [{ snapshotId: 1, quantity: 4 }], new Map(), 1e9)
        .errors,
    ).toEqual(['Dòng #1 chỉ còn trả được 3 sản phẩm.']);
    expect(
      buildReturnLines(
        snaps,
        [{ snapshotId: 1, quantity: 2 }],
        new Map([[1, 2]]),
        1e9,
      ).errors,
    ).toEqual(['Dòng #1 chỉ còn trả được 1 sản phẩm.']);
  });
  it('dòng lạ, lặp, số lượng 0', () => {
    const r = buildReturnLines(
      snaps,
      [
        { snapshotId: 9, quantity: 1 },
        { snapshotId: 2, quantity: 0 },
        { snapshotId: 2, quantity: 1 },
      ],
      new Map(),
      1e9,
    );
    expect(r.errors).toEqual([
      'Dòng #9 không thuộc đơn.',
      'Số lượng trả của dòng #2 phải từ 1.',
      'Dòng #2 bị lặp.',
    ]);
  });
  it('tổng hoàn không vượt tiền hàng của đơn', () => {
    const r = buildReturnLines(
      snaps,
      [
        { snapshotId: 1, quantity: 3 },
        { snapshotId: 2, quantity: 1 },
      ],
      new Map(),
      349_998,
    );
    expect(r.total).toBe(349_998);
    expect(r.lines[1].refund).toBe(49_999);
  });
});

describe('luồng và hạn', () => {
  it('chuyển trạng thái hợp lệ', () => {
    expect(canMove('REQUESTED', 'APPROVED')).toBe(true);
    expect(canMove('REFUNDED', 'APPROVED')).toBe(false);
    expect(canMove('REJECTED', 'DISPUTED')).toBe(true);
  });
  it('7 ngày kể từ lúc giao', () => {
    const now = new Date('2026-11-10T00:00:00Z');
    expect(withinWindow(new Date('2026-11-03T00:00:00Z'), now)).toBe(true);
    expect(withinWindow(new Date('2026-11-02T23:00:00Z'), now)).toBe(false);
    expect(withinWindow(null, now)).toBe(false);
  });
});

describe('chưa nhận được hàng', () => {
  const order = {
    totalAmount: 380_000,
    shippingFee: 30_000,
    shippingDiscount: 10_000,
  };
  const lines = [
    { id: 1, quantity: 3 },
    { id: 2, quantity: 1 },
  ];

  it('gồm toàn bộ đơn và hoàn phí ship thực trả', () => {
    expect(notReceivedRequest(lines, new Map(), order)).toEqual({
      items: [
        { snapshotId: 1, quantity: 3 },
        { snapshotId: 2, quantity: 1 },
      ],
      shippingRefund: 20_000,
      error: null,
    });
  });

  it('đã trả một phần thì không báo chưa nhận được', () => {
    expect(
      notReceivedRequest(lines, new Map([[2, 1]]), order).error,
    ).not.toBeNull();
  });

  it('chỉ lý do NOT_RECEIVED được bỏ qua bước gửi trả', () => {
    expect(isNoGoodsReason('NOT_RECEIVED')).toBe(true);
    expect(isNoGoodsReason('DAMAGED')).toBe(false);
  });
});

describe('UC25 — shop khiếu nại lên sàn', () => {
  it('shop khiếu nại được khi yêu cầu chờ xử lý hoặc hàng trả đang về, và sàn chưa kết luận', () => {
    expect(canShopDispute('REQUESTED', null)).toBe(true);
    expect(canShopDispute('SHIPPING_BACK', null)).toBe(true);
    expect(canShopDispute('SHIPPING_BACK', 'Sàn đã kết luận')).toBe(false);
    for (const s of [
      'APPROVED',
      'RECEIVED',
      'REFUNDED',
      'REJECTED',
      'DISPUTED',
      'CANCELLED',
    ]) {
      expect(canShopDispute(s, null)).toBe(false);
    }
  });

  it('luồng trạng thái cho phép khiếu nại từ SHIPPING_BACK và sàn trả về SHIPPING_BACK', () => {
    expect(canMove('SHIPPING_BACK', 'DISPUTED')).toBe(true);
    expect(canMove('DISPUTED', 'SHIPPING_BACK')).toBe(true);
    expect(canMove('RECEIVED', 'DISPUTED')).toBe(false);
  });
});
