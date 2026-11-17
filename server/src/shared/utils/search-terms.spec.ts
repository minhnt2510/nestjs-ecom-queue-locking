import { keywordTerms } from './search-terms.js';

describe('tách từ khóa tìm kiếm', () => {
  it('tách theo khoảng trắng, bỏ trùng không phân biệt hoa thường', () => {
    expect(keywordTerms('  tai   nghe Sony sony ')).toEqual([
      'tai',
      'nghe',
      'Sony',
    ]);
  });

  it('rỗng hoặc chỉ có khoảng trắng thì không có từ nào', () => {
    expect(keywordTerms('')).toEqual([]);
    expect(keywordTerms('   ')).toEqual([]);
    expect(keywordTerms(undefined)).toEqual([]);
  });

  it('giữ tối đa 6 từ', () => {
    expect(keywordTerms('a b c d e f g h')).toHaveLength(6);
  });
});
