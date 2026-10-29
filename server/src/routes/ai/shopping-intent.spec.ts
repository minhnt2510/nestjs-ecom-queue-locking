import { mergeIntent, sanitizeAiIntent } from './shopping-intent.js';

const cats = ['Thời trang nam', 'Phụ kiện', 'Giày dép'];

describe('hiểu ý câu hỏi mua sắm', () => {
  it('chỉ giữ danh mục có thật, bỏ từ rỗng/trùng, đổi giá ngược', () => {
    const r = sanitizeAiIntent(
      { keywords: ['kính râm', 'kính râm', 'dép', '', 'x'], categories: ['phụ kiện', 'Đồ bơi'], minPrice: 300000, maxPrice: 100000 },
      cats,
    );
    expect(r).toEqual({ keywords: ['kính râm', 'dép'], categories: ['Phụ kiện'], minPrice: 100000, maxPrice: 300000 });
  });

  it('JSON rỗng hoặc sai kiểu → null', () => {
    expect(sanitizeAiIntent(null, cats)).toBeNull();
    expect(sanitizeAiIntent({ keywords: 'áo' }, cats)).toBeNull();
    expect(sanitizeAiIntent({ maxPrice: -5 }, cats)).toBeNull();
  });

  it('giá đọc từ câu chữ được ưu tiên, từ khóa gộp cả hai', () => {
    const ai = { keywords: ['kính râm', 'dép'], categories: ['Phụ kiện'], maxPrice: 500000 };
    expect(mergeIntent({ keywords: ['đi biển'], maxPrice: 300000 }, ai)).toEqual({
      keywords: ['kính râm', 'dép', 'đi biển'],
      categories: ['Phụ kiện'],
      minPrice: undefined,
      maxPrice: 300000,
    });
  });

  it('AI không trả lời → giữ nguyên ý định theo luật', () => {
    expect(mergeIntent({ keywords: ['laptop'], minPrice: 1, maxPrice: 2 }, null)).toEqual({ keywords: ['laptop'], categories: [], minPrice: 1, maxPrice: 2 });
  });
});
