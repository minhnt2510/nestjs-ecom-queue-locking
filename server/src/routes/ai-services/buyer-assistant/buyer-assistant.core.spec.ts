import {
  extractOrderId,
  fallbackAnswer,
  parseToolChoice,
  policyFacts,
  routeByKeywords,
} from './buyer-assistant.core.js';

describe('trợ lý AI người mua', () => {
  it('đọc mã đơn trong câu hỏi', () => {
    expect(extractOrderId('đơn #123 tới đâu rồi')).toBe(123);
    expect(extractOrderId('kiểm tra đơn hàng số 45 giúp mình')).toBe(45);
    expect(extractOrderId('mã đơn 7')).toBe(7);
    expect(extractOrderId('áo dưới 500k')).toBeNull();
  });

  it('chọn công cụ theo từ khóa', () => {
    expect(routeByKeywords('Đơn #12 đang ở đâu?')).toBe('order_status');
    expect(routeByKeywords('Đơn hàng gần đây của tôi thế nào?')).toBe(
      'my_orders',
    );
    expect(routeByKeywords('Chính sách đổi trả bao nhiêu ngày?')).toBe(
      'policy',
    );
    expect(routeByKeywords('Yêu cầu trả hàng của tôi tới đâu rồi?')).toBe(
      'my_returns',
    );
    expect(routeByKeywords('Gợi ý quà tặng dưới 500k')).toBe('products');
  });

  it('chỉ nhận lựa chọn công cụ hợp lệ từ AI', () => {
    expect(parseToolChoice('{"tool":"order_status","orderId":"9"}')).toEqual({
      tool: 'order_status',
      orderId: 9,
    });
    expect(parseToolChoice('{"tool":"cancel_order"}')).toBeNull();
    expect(parseToolChoice('không biết')).toBeNull();
  });

  it('trả lời dự phòng dùng đúng dữ liệu', () => {
    expect(
      fallbackAnswer({
        tool: 'order_status',
        data: { found: false, orderId: 5 },
        links: [],
      }),
    ).toContain('#5');
    const text = fallbackAnswer({
      tool: 'my_orders',
      data: {
        orders: [
          { id: 3, status: 'PENDING_DELIVERY', total: 250000, shop: 'Shop A' },
        ],
      },
      links: [],
    });
    expect(text).toContain('Đang giao');
    expect(text).toContain('250.000đ');
    expect(
      fallbackAnswer({
        tool: 'policy',
        data: { facts: policyFacts(7, 48) },
        links: [],
      }),
    ).toContain('7 ngày');
  });
});
