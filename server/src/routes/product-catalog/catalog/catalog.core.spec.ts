import {
  completeness,
  normalizeAttributeValue,
  previewChanges,
  reorderSuggestion,
  type SkuCurrent,
} from './catalog.core.js';

describe('completeness', () => {
  it('đủ mọi tiêu chí = 100', () => {
    const r = completeness({
      name: 'Áo thun cotton cổ tròn',
      description: 'x'.repeat(120),
      categoryCount: 1,
      skus: [
        { images: ['a', 'b'], weightGram: 300, sellerSku: 'AT-01' },
        { images: ['c'], weightGram: 300, sellerSku: 'AT-02' },
      ],
    });
    expect(r.score).toBe(100);
    expect(r.missing.length).toBe(0);
  });
  it('thiếu nhiều thứ: điểm thấp, gợi ý xếp theo điểm', () => {
    const r = completeness({
      name: 'Áo',
      description: 'ngắn',
      categoryCount: 0,
      skus: [{ images: ['a', 'a'], weightGram: null, sellerSku: null }],
    });
    expect(r.score).toBe(0);
    expect(r.missing[0].points).toBe(20);
    expect(r.missing.map((m) => m.key).includes('sellerSku')).toBe(true);
  });
});

describe('previewChanges', () => {
  const cur = new Map<number, SkuCurrent>([
    [
      1,
      {
        id: 1,
        price: 100_000,
        stock: 10,
        lowStockThreshold: null,
        weightGram: null,
        sellerSku: 'A-1',
        deleted: false,
      },
    ],
    [
      2,
      {
        id: 2,
        price: 200_000,
        stock: 5,
        lowStockThreshold: 3,
        weightGram: 500,
        sellerSku: null,
        deleted: false,
      },
    ],
    [
      3,
      {
        id: 3,
        price: 1,
        stock: 0,
        lowStockThreshold: null,
        weightGram: null,
        sellerSku: null,
        deleted: true,
      },
    ],
  ]);
  const taken = new Map([
    ['A-1', 1],
    ['B-9', 9],
  ]);

  it('sửa hợp lệ cho diff đúng', () => {
    const [p] = previewChanges(
      [
        {
          skuId: 1,
          price: 90_000,
          stock: 12,
          expectedStock: 10,
          weightGram: 250,
        },
      ],
      cur,
      taken,
    );
    expect(p.ok).toBe(true);
    expect(p.diff.map((d) => d.field).join(',')).toBe('price,stock,weightGram');
  });
  it('tồn đã đổi, giá âm, mã trùng, SKU lạ, SKU đã xóa đều báo lỗi', () => {
    const r = previewChanges(
      [
        { skuId: 2, stock: 4, expectedStock: 6, price: -1, sellerSku: 'B-9' },
        { skuId: 7, price: 1 },
        { skuId: 3, price: 2 },
      ],
      cur,
      taken,
    );
    expect(r[0].ok).toBe(false);
    expect(r[0].errors.length).toBe(3);
    expect(r[1].errors[0]).toBe('SKU không thuộc shop');
    expect(r[2].errors[0]).toBe('SKU đã ngừng bán');
  });
  it('không đổi gì thì diff rỗng; mã SKU lặp trong cùng lần sửa bị chặn', () => {
    const r = previewChanges(
      [
        { skuId: 1, price: 100_000 },
        { skuId: 2, sellerSku: 'X' },
        { skuId: 1, sellerSku: 'X' },
      ],
      cur,
      taken,
    );
    expect(r[0].diff.length).toBe(0);
    expect(r[1].ok).toBe(true);
    expect(r[2].ok).toBe(false);
  });
});

describe('reorderSuggestion', () => {
  it('bán đều 2/ngày, còn 10: đủ 5 ngày, gợi ý nhập 24', () => {
    const r = reorderSuggestion(10, 28, 60);
    expect(r.dailyRate).toBe(2);
    expect(r.daysLeft).toBe(5);
    expect(r.suggest).toBe(24);
  });
  it('14 ngày chưa bán thì dùng 30 ngày; không bán gì thì không gợi ý', () => {
    expect(reorderSuggestion(0, 0, 30).suggest).toBe(17);
    expect(reorderSuggestion(5, 0, 0).suggest).toBe(0);
    expect(reorderSuggestion(100, 14, 30).suggest).toBe(0);
  });
});

describe('normalizeAttributeValue', () => {
  const sel = {
    id: 1,
    code: 'material',
    name: 'Chất liệu',
    type: 'SELECT' as const,
    options: ['Cotton', 'Polyester'],
    required: true,
  };
  it('SELECT nhận đúng lựa chọn (không phân biệt hoa thường), báo lỗi khi sai hoặc thiếu', () => {
    const ok = normalizeAttributeValue(sel, 'cotton');
    expect(ok.ok && !ok.clear ? ok.data.valueOption : null).toBe('Cotton');
    expect(normalizeAttributeValue(sel, 'Len').ok).toBe(false);
    expect(normalizeAttributeValue(sel, '').ok).toBe(false);
  });
  it('NUMBER, BOOLEAN, TEXT và xóa giá trị không bắt buộc', () => {
    const n = normalizeAttributeValue(
      { ...sel, type: 'NUMBER', required: false },
      '12,5',
    );
    expect(n.ok && !n.clear ? n.data.valueNumber : null).toBe(12.5);
    const b = normalizeAttributeValue({ ...sel, type: 'BOOLEAN' }, 'Có');
    expect(b.ok && !b.clear ? b.data.valueBool : null).toBe(true);
    expect(normalizeAttributeValue({ ...sel, type: 'NUMBER' }, 'abc').ok).toBe(
      false,
    );
    const c = normalizeAttributeValue(
      { ...sel, type: 'TEXT', required: false },
      '  ',
    );
    expect(c.ok && c.clear).toBe(true);
  });
});
