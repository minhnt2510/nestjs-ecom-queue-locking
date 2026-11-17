import { contentChanges, type ContentSnapshot } from './content-version.js';

const before: ContentSnapshot = {
  translations: [{ languageId: 1, name: 'Áo thun', description: 'Mô tả  dài' }],
  categoryIds: [3, 1],
  skuImages: [['a.jpg', 'b.jpg'], ['c.jpg']],
};

describe('contentChanges', () => {
  it('gửi lại y nguyên (khác khoảng trắng, thứ tự) thì không đổi', () => {
    expect(
      contentChanges(before, {
        translations: [
          { languageId: 1, name: ' Áo thun ', description: 'Mô tả dài' },
        ],
        categoryIds: [1, 3],
        skuImages: [['c.jpg'], ['b.jpg', 'a.jpg']],
      }).length,
    ).toBe(0);
  });
  it('đổi tên, danh mục, ảnh đều bị phát hiện', () => {
    expect(
      contentChanges(before, {
        translations: [
          { languageId: 1, name: 'Áo thun mới', description: 'Mô tả dài' },
        ],
        categoryIds: [1],
        skuImages: [['a.jpg']],
      }).join(','),
    ).toBe('name,categories,images');
  });
  it('thêm bản dịch ngôn ngữ mới tính là đổi nội dung', () => {
    expect(
      contentChanges(before, {
        translations: [
          { languageId: 2, name: 'T-shirt', description: 'Long text' },
        ],
      }).join(','),
    ).toBe('name,description');
  });
});
