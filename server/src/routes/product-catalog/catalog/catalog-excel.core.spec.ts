import { mapHeaders, parseRow } from './catalog-excel.core.js';

describe('mapHeaders', () => {
  it('nhận tiêu đề không phân biệt hoa thường, báo cột bắt buộc thiếu', () => {
    const ok = mapHeaders([
      'id sku',
      'Tên sản phẩm',
      ' Giá (đ) ',
      'Tồn kho',
      'Mã SKU',
    ]);
    expect(ok.missing.length).toBe(0);
    expect(ok.index.sellerSku).toBe(4);
    expect(mapHeaders(['ID SKU', 'Tên sản phẩm']).missing.join(',')).toBe(
      'Giá (đ),Tồn kho',
    );
  });
});

describe('parseRow', () => {
  it('dòng sửa: chỉ lấy cột có giá trị, hiểu số có dấu chấm ngăn cách', () => {
    const r = parseRow(2, {
      skuId: '51',
      price: '9.891.000',
      stock: '6',
      weightGram: '',
    });
    expect(r.errors.length).toBe(0);
    expect(r.data?.kind).toBe('UPDATE');
    expect(JSON.stringify(r.data)).toBe(
      '{"kind":"UPDATE","skuId":51,"price":9891000,"stock":6,"weightGram":null}',
    );
  });
  it('dòng mới thiếu thương hiệu, giá sai, ảnh sai bị báo lỗi', () => {
    const r = parseRow(3, {
      name: 'Áo thun',
      price: 'abc',
      stock: '5',
      images: 'http://a.com/x.jpg | hinh.jpg',
    });
    expect(r.data).toBeNull();
    expect(r.errors.length).toBe(3);
  });
  it('dòng mới hợp lệ, dòng trống bỏ qua', () => {
    const r = parseRow(4, {
      name: 'Áo thun cotton',
      price: '150000',
      stock: '20',
      brand: 'Apple',
      images: 'https://a.com/1.jpg|https://a.com/2.jpg',
    });
    expect(r.errors.length).toBe(0);
    expect(r.data?.kind).toBe('CREATE');
    expect(parseRow(5, { name: ' ', price: '' }).data).toBeNull();
  });
});
