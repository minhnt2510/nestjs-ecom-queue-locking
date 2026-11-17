import {
  ORDER_SLA,
  autoCancelReason,
  operationMetrics,
  orderSla,
} from './order-sla.js';

const H = 3_600_000;
const t0 = new Date('2026-10-20T00:00:00.000Z');
const at = (h: number) => new Date(t0.getTime() + h * H);

describe('orderSla', () => {
  it('chờ xác nhận: OK, sắp hạn, quá hạn theo 24 giờ', () => {
    const o = { status: 'PENDING_CONFIRMATION', createdAt: t0, history: [] };
    expect(orderSla(o, at(10))?.state).toBe('OK');
    expect(orderSla(o, at(19))?.state).toBe('SOON');
    expect(orderSla(o, at(24))?.state).toBe('OVERDUE');
    expect(orderSla(o, at(1))?.kind).toBe('CONFIRM');
  });
  it('chờ lấy hàng: hạn 48 giờ kể từ lúc xác nhận', () => {
    const o = {
      status: 'PENDING_PICKUP',
      createdAt: t0,
      history: [{ newStatus: 'PENDING_PICKUP', createdAt: at(20) }],
    };
    const s = orderSla(o, at(50));
    expect(s?.kind).toBe('HANDOVER');
    expect(s?.deadline.getTime()).toBe(at(68).getTime());
    expect(s?.state).toBe('OK');
    expect(orderSla(o, at(60))?.state).toBe('SOON');
    expect(orderSla(o, at(69))?.state).toBe('OVERDUE');
  });
  it('trạng thái khác không có hạn', () => {
    expect(
      orderSla(
        { status: 'PENDING_DELIVERY', createdAt: t0, history: [] },
        at(100),
      ),
    ).toBeNull();
  });
});

describe('operationMetrics', () => {
  it('đếm hủy do shop, trễ hạn và thời gian xử lý', () => {
    const m = operationMetrics([
      // đúng hạn: xác nhận sau 2h, bàn giao sau 10h → 12h
      {
        status: 'DELIVERED',
        createdAt: t0,
        history: [
          {
            newStatus: 'PENDING_PICKUP',
            createdAt: at(2),
            actorType: 'SELLER',
            reason: null,
          },
          {
            newStatus: 'PENDING_DELIVERY',
            createdAt: at(12),
            actorType: 'SELLER',
            reason: null,
          },
        ],
      },
      // trễ xác nhận (30h) → 36h
      {
        status: 'PENDING_DELIVERY',
        createdAt: t0,
        history: [
          {
            newStatus: 'PENDING_PICKUP',
            createdAt: at(30),
            actorType: 'SELLER',
            reason: null,
          },
          {
            newStatus: 'PENDING_DELIVERY',
            createdAt: at(36),
            actorType: 'COURIER',
            reason: null,
          },
        ],
      },
      {
        status: 'CANCELLED',
        createdAt: t0,
        history: [
          {
            newStatus: 'CANCELLED',
            createdAt: at(1),
            actorType: 'SELLER',
            reason: 'Hết hàng',
          },
        ],
      },
      {
        status: 'CANCELLED',
        createdAt: t0,
        history: [
          {
            newStatus: 'CANCELLED',
            createdAt: at(25),
            actorType: 'SYSTEM',
            reason: ORDER_SLA.autoCancelReason,
          },
        ],
      },
      {
        status: 'CANCELLED',
        createdAt: t0,
        history: [
          {
            newStatus: 'CANCELLED',
            createdAt: at(1),
            actorType: 'BUYER',
            reason: 'Đổi ý',
          },
        ],
      },
    ]);
    expect(m.totalOrders).toBe(5);
    expect(m.shopCancelled).toBe(2);
    expect(m.shopCancelRate).toBe(40);
    expect(m.handedOver).toBe(2);
    expect(m.lateOrders).toBe(1);
    expect(m.lateRate).toBe(50);
    expect(m.avgProcessingHours).toBe(24);
  });
});

describe('hạn theo shop (GĐ4.4)', () => {
  const sla = { confirmHours: 8, handoverHours: 24 };
  it('dùng giờ của shop, sắp hạn khi còn 1/4', () => {
    const o = { status: 'PENDING_CONFIRMATION', createdAt: t0, history: [] };
    expect(orderSla(o, at(5), sla)?.state).toBe('OK');
    expect(orderSla(o, at(6), sla)?.state).toBe('SOON');
    expect(orderSla(o, at(8), sla)?.state).toBe('OVERDUE');
    const p = {
      status: 'PENDING_PICKUP',
      createdAt: t0,
      history: [{ newStatus: 'PENDING_PICKUP', createdAt: at(2) }],
    };
    expect(orderSla(p, at(20), sla)?.state).toBe('SOON');
    expect(orderSla(p, at(26), sla)?.state).toBe('OVERDUE');
  });
  it('trễ tính theo hạn của shop; tự hủy nhận theo tiền tố lý do', () => {
    const m = operationMetrics(
      [
        {
          status: 'DELIVERED',
          createdAt: t0,
          history: [
            {
              newStatus: 'PENDING_PICKUP',
              createdAt: at(10),
              actorType: 'SELLER',
              reason: null,
            },
            {
              newStatus: 'PENDING_DELIVERY',
              createdAt: at(12),
              actorType: 'COURIER',
              reason: null,
            },
          ],
        },
        {
          status: 'CANCELLED',
          createdAt: t0,
          history: [
            {
              newStatus: 'CANCELLED',
              createdAt: at(9),
              actorType: 'SYSTEM',
              reason: autoCancelReason(8),
            },
          ],
        },
      ],
      sla,
    );
    expect(m.lateOrders).toBe(1);
    expect(m.shopCancelled).toBe(1);
    expect(autoCancelReason(24)).toBe(ORDER_SLA.autoCancelReason);
  });
});
