import {
  buildSuggestions,
  daysOfStock,
  fallbackAnswer,
  parseDays,
  parseToolChoice,
  routeByKeywords,
  SAMPLE_QUESTIONS,
  type SuggestionInput,
} from './seller-assistant.core.js';

const base: SuggestionInput = {
  confirmOverdue: 0,
  confirmSoon: 0,
  handoverOverdue: 0,
  handoverSoon: 0,
  stocks: [],
  openReturns: 0,
  returnsDueSoon: 0,
  cancelRate: 0,
  previousCancelRate: 0,
};

describe('trợ lý AI người bán', () => {
  it('kỳ thống kê suy từ câu hỏi', () => {
    expect(parseDays('Doanh thu 7 ngày qua')).toBe(7);
    expect(parseDays('tuần này bán sao')).toBe(7);
    expect(parseDays('hôm nay có bao nhiêu đơn')).toBe(1);
    expect(parseDays('tháng này')).toBe(30);
    expect(parseDays('500 ngày')).toBe(90);
  });

  it('câu hỏi mẫu được chọn đúng công cụ theo từ khóa', () => {
    expect(SAMPLE_QUESTIONS.map(routeByKeywords)).toEqual([
      'overview',
      'orders_attention',
      'top_products',
      'inventory',
      'returns',
      'finance',
    ]);
    expect(routeByKeywords('xin chào')).toBe('overview');
  });

  it('chỉ nhận lựa chọn công cụ hợp lệ từ AI', () => {
    expect(
      parseToolChoice('```json\n{"tool":"inventory","days":14}\n```'),
    ).toEqual({ tool: 'inventory', days: 14 });
    expect(parseToolChoice('{"tool":"delete_orders"}')).toBeNull();
    expect(parseToolChoice('không biết')).toBeNull();
    expect(parseToolChoice('{"tool":"overview","days":"abc"}')).toEqual({
      tool: 'overview',
      days: null,
    });
  });

  it('số ngày còn bán được theo tốc độ bán', () => {
    expect(daysOfStock({ stock: 10, sold: 14, windowDays: 14 })).toBe(10);
    expect(daysOfStock({ stock: 10, sold: 0, windowDays: 14 })).toBeNull();
  });

  it('không có vấn đề thì không có gợi ý', () => {
    expect(buildSuggestions(base)).toEqual([]);
  });

  it('gợi ý xếp theo mức ưu tiên, việc gấp lên trước', () => {
    const s = buildSuggestions({
      ...base,
      confirmSoon: 2,
      confirmOverdue: 1,
      stocks: [
        {
          skuId: 1,
          productId: 1,
          name: 'Áo A',
          stock: 0,
          sold: 20,
          windowDays: 14,
        },
        {
          skuId: 2,
          productId: 2,
          name: 'Áo B',
          stock: 3,
          sold: 14,
          windowDays: 14,
        },
        {
          skuId: 3,
          productId: 3,
          name: 'Áo C',
          stock: 100,
          sold: 1,
          windowDays: 14,
        },
      ],
    });
    expect(s.map((x) => x.key)).toEqual([
      'confirm-overdue',
      'out-of-stock',
      'running-low',
      'sla-soon',
    ]);
    expect(s.find((x) => x.key === 'running-low')?.level).toBe('HIGH');
    expect(s.find((x) => x.key === 'running-low')?.detail).toContain('Áo B');
  });

  it('tỷ lệ hủy chỉ cảnh báo khi cao và đang tăng', () => {
    expect(
      buildSuggestions({ ...base, cancelRate: 8, previousCancelRate: 10 }),
    ).toEqual([]);
    expect(
      buildSuggestions({ ...base, cancelRate: 8, previousCancelRate: 3 })[0]
        .key,
    ).toBe('cancel-rate');
  });

  it('trả lời dự phòng dùng đúng số liệu', () => {
    const text = fallbackAnswer({
      tool: 'finance',
      days: 30,
      links: [],
      data: {
        balance: 1_000_000,
        available: 400_000,
        held: 600_000,
        pendingWithdrawal: 0,
        payingWithdrawal: 0,
      },
    });
    expect(text).toContain('1.000.000đ');
    expect(text).toContain('400.000đ');
  });
});
