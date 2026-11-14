/** Bảng quy đổi kích cỡ theo loại sản phẩm và cách chọn bảng cho một phân loại (dùng ở trang sản phẩm). */
export type SizeGuideKind = 'shoes' | 'womens' | 'mens' | 'trousers' | 'bracelet' | 'ring';

const CATEGORY = { FASHION: 42, TEE: 47, TROUSER: 48, SHIRT: 49 } as const;

/** Bảng nào hợp với phân loại này; null = phân loại không phải kích cỡ cơ thể (màu, dung tích, khăn, cà vạt...). */
export function sizeGuideKind(variantName: string, categoryId?: number, productName = ''): SizeGuideKind | null {
  const v = variantName.toLocaleLowerCase('vi');
  const name = productName.toLocaleLowerCase('vi');
  if (v.includes('cỡ giày')) return 'shoes';
  if (v.includes('vòng eo')) return 'trousers';
  if (v.includes('cỡ vòng tay')) return 'bracelet';
  if (v.includes('ni nhẫn')) return 'ring';
  if (!v.includes('kích cỡ') && !v.includes('size')) return null;
  if (name.includes('khăn') || name.includes('cà vạt')) return null;
  if (categoryId === CATEGORY.TROUSER) return 'trousers';
  if (categoryId === CATEGORY.FASHION) return 'womens';
  if (categoryId === CATEGORY.TEE || categoryId === CATEGORY.SHIRT) return 'mens';
  return null;
}

export interface SizeChart {
  title: string;
  head: string[];
  rows: string[][];
  howTo: string[];
  tips: string[];
}

export const SIZE_CHARTS: Record<SizeGuideKind, SizeChart> = {
  shoes: {
    title: 'Giày da (cỡ EU)',
    head: ['EU', 'UK', 'US', 'Dài bàn chân'],
    rows: [
      ['39', '6', '7', '24,3 – 24,7 cm'],
      ['40', '6,5', '7,5', '24,8 – 25,3 cm'],
      ['41', '7,5', '8,5', '25,4 – 25,9 cm'],
      ['42', '8', '9', '26,0 – 26,5 cm'],
      ['43', '9', '10', '26,6 – 27,1 cm'],
    ],
    howTo: [
      'Đứng thẳng trên tờ giấy, đánh dấu điểm gót và đầu ngón chân dài nhất rồi đo khoảng cách.',
      'Đo vào buổi chiều (lúc bàn chân nở nhất) và lấy số đo của bàn chân dài hơn.',
    ],
    tips: [
      'Phom Oxford và Derby của xưởng ôm chân: mu bàn chân cao hoặc chân bè (bề ngang trên 10 cm) nên tăng 1 size.',
      'Giày da mới hơi chật sẽ giãn vừa sau 1–2 tuần; nếu rộng, dùng thêm lót gót da.',
    ],
  },
  womens: {
    title: 'Thời trang nữ',
    head: ['Size', 'Cân nặng', 'Chiều cao', 'Ngực', 'Eo', 'Mông'],
    rows: [
      ['S', '42 – 49 kg', '150 – 158 cm', '80 – 84', '62 – 66', '86 – 90'],
      ['M', '50 – 56 kg', '155 – 163 cm', '84 – 88', '66 – 70', '90 – 94'],
      ['L', '57 – 64 kg', '160 – 168 cm', '88 – 93', '70 – 75', '94 – 99'],
      ['XL', '65 – 72 kg', '163 – 170 cm', '93 – 98', '75 – 80', '99 – 104'],
    ],
    howTo: [
      'Ngực: đo vòng quanh chỗ nở nhất. Eo: chỗ nhỏ nhất. Mông: chỗ nở nhất, khép hai chân.',
      'Đo sát người nhưng không siết thước; số đo vòng tính bằng cm.',
    ],
    tips: ['Lụa ít co giãn: số đo nằm giữa hai size thì chọn size lớn hơn.', 'Đầm ôm hoặc cắt xéo (bias cut): ưu tiên số đo vòng mông khi chọn size.'],
  },
  mens: {
    title: 'Áo nam (sơ mi, áo thun & polo)',
    head: ['Size', 'Cổ áo sơ mi', 'Cân nặng', 'Chiều cao', 'Vòng ngực'],
    rows: [
      ['S', '38 cm', '55 – 62 kg', '162 – 168 cm', '88 – 92 cm'],
      ['M', '39 cm', '63 – 69 kg', '168 – 173 cm', '92 – 98 cm'],
      ['L', '40 cm', '70 – 77 kg', '172 – 178 cm', '98 – 104 cm'],
      ['XL', '41 cm', '78 – 85 kg', '176 – 183 cm', '104 – 110 cm'],
    ],
    howTo: ['Cổ áo: đo vòng quanh chân cổ, đặt một ngón tay giữa thước và cổ.', 'Ngực: đo vòng quanh chỗ nở nhất, hai tay buông thả.'],
    tips: ['Sơ mi ghi "Size 39 (M)" nghĩa là cổ áo 39 cm, form size M.', 'Thích mặc rộng hoặc áo phom oversize: giữ đúng size, không cần tăng.'],
  },
  trousers: {
    title: 'Quần tây & quần jeans',
    head: ['Size', 'Size chữ', 'Vòng eo', 'Vòng mông', 'Cân nặng gợi ý'],
    rows: [
      ['29', 'S', '74 – 76 cm', '90 – 93 cm', '58 – 64 kg'],
      ['30', 'M', '77 – 79 cm', '93 – 96 cm', '64 – 70 kg'],
      ['31', 'L', '80 – 82 cm', '96 – 99 cm', '70 – 75 kg'],
      ['32', 'XL', '83 – 86 cm', '99 – 102 cm', '75 – 80 kg'],
    ],
    howTo: ['Vòng eo: đo ngang rốn (quần cạp cao: cao hơn rốn khoảng 2 cm).', 'Vòng mông: đo quanh chỗ nở nhất, khép hai chân.'],
    tips: ['Gấu quần chừa sẵn 4 cm, tiệm sửa lai miễn phí theo chiều cao.', 'Vòng eo nằm giữa hai size: chọn size lớn hơn.'],
  },
  bracelet: {
    title: 'Vòng tay bạc',
    head: ['Size', 'Chu vi cổ tay', 'Chu vi vòng'],
    rows: [
      ['S', '14 – 15 cm', '16 cm'],
      ['M', '15 – 16 cm', '17 cm'],
      ['L', '16 – 17,5 cm', '18,5 cm'],
    ],
    howTo: ['Quấn một sợi chỉ hoặc thước dây quanh cổ tay, ngay dưới xương cổ tay, rồi đo chiều dài.'],
    tips: ['Thích đeo lỏng: chọn tăng 1 size.'],
  },
  ring: {
    title: 'Nhẫn bạc',
    head: ['Ni', 'Chu vi trong', 'Đường kính trong'],
    rows: [
      ['10', '50 mm', '15,9 mm'],
      ['12', '52 mm', '16,5 mm'],
      ['14', '54 mm', '17,2 mm'],
      ['16', '56 mm', '17,8 mm'],
      ['18', '58 mm', '18,5 mm'],
      ['20', '60 mm', '19,1 mm'],
    ],
    howTo: ['Quấn sợi chỉ quanh chân ngón tay đeo nhẫn, đánh dấu chỗ giao nhau rồi đo chiều dài (chu vi).', 'Hoặc đo đường kính trong của một chiếc nhẫn vừa tay.'],
    tips: ['Đo vào cuối ngày, khi ngón tay nở nhất.', 'Nhẫn cặp có thể ghi ni riêng cho từng chiếc trong ghi chú đơn hàng.'],
  },
};
