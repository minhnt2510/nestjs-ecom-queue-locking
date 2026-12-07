/**
 * Hiểu nhu cầu / dịp mua sắm không nêu tên mặt hàng ("đồ đi dự tiệc", "quà cho mẹ", "đi biển")
 * thành các loại sản phẩm sàn đang bán. Chạy được cả khi không có AI; khi có AI thì AI bổ sung thêm.
 * Hàm thuần để unit test.
 */

/** Bỏ dấu tiếng Việt, chữ thường, chỉ giữ chữ và số cách nhau một khoảng trắng. */
export function foldVietnamese(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

interface NeedRule {
  /** Cụm từ (đã bỏ dấu) — khớp nguyên cụm, không khớp giữa chữ. */
  phrases: string[];
  /** Chỉ áp dụng khi câu có thêm một trong các cụm này (vd. quà + "mẹ"). */
  with?: string[];
  /** Loại sản phẩm gợi ý, viết như tên sản phẩm/danh mục trên sàn. */
  products: string[];
}

const GIFT = ['qua', 'qua tang', 'tang', 'bieu', 'sinh nhat', 'ky niem', 'mung'];

/** Thứ tự quan trọng: quy tắc cụ thể (quà cho mẹ) đứng trước quy tắc chung (quà). */
const NEED_RULES: NeedRule[] = [
  {
    phrases: ['du tiec', 'di tiec', 'tiec', 'dam cuoi', 'dam hoi', 'da hoi', 'su kien', 'gala', 'hen ho', 'le cuoi'],
    products: ['áo sơ mi', 'quần', 'giày', 'đồng hồ', 'nhẫn', 'vòng tay', 'nước hoa', 'ví'],
  },
  {
    phrases: ['di lam', 'cong so', 'van phong', 'phong van', 'di hop', 'doanh nhan', 'cong tac', 'lich su', 'thanh lich'],
    products: ['áo sơ mi', 'quần', 'giày', 'bút', 'đồng hồ', 'ví', 'balo'],
  },
  {
    phrases: ['di bien', 'du lich', 'nghi mat', 'da ngoai', 'picnic', 'di choi', 'dao pho', 'cuoi tuan', 'mua he'],
    products: ['áo thun', 'polo', 'kính', 'balo', 'ví'],
  },
  {
    phrases: GIFT,
    with: ['me', 'vo', 'ban gai', 'nguoi yeu', 'chi', 'em gai', 'co giao', 'ba', 'nu', 'phu nu', '8 3', '20 10'],
    products: ['nước hoa', 'nhẫn', 'vòng tay', 'nến', 'trà'],
  },
  {
    phrases: GIFT,
    with: ['bo', 'cha', 'chong', 'ban trai', 'anh', 'em trai', 'sep', 'thay', 'ong', 'nam', 'dong nghiep', 'doi tac'],
    products: ['bút', 'ví', 'đồng hồ', 'nước hoa', 'trà'],
  },
  {
    phrases: ['tan gia', 'trang tri', 'phong khach', 'phong ngu', 'ban lam viec', 'nha moi', 'decor', 'noi that'],
    products: ['nến', 'gốm', 'thảm', 'trà', 'trầm'],
  },
  {
    phrases: ['thu gian', 'thom', 'mui thom', 'thien', 'ngu ngon', 'xong nha', 'khu mui'],
    products: ['nến', 'tinh dầu', 'trầm', 'nước hoa'],
  },
  {
    phrases: ['tet', 'qua tet', 'bieu tet', 'trung thu'],
    products: ['trà', 'gốm', 'nến', 'bút'],
  },
  {
    phrases: GIFT,
    products: ['bút', 'ví', 'đồng hồ', 'nước hoa', 'nến', 'vòng tay'],
  },
];

const hasPhrase = (folded: string, phrase: string) =>
  ` ${folded} `.includes(` ${phrase} `);

/**
 * Loại sản phẩm phù hợp với nhu cầu trong câu (tối đa `max`), rỗng nếu câu không nêu dịp/nhu cầu nào quen thuộc.
 * Vd. "đồ đi dự tiệc" → ["áo sơ mi", "quần", "giày", "đồng hồ", ...].
 */
export function needKeywords(text: string, max = 8): string[] {
  const folded = foldVietnamese(text);
  const out: string[] = [];
  let giftHandled = false;
  for (const rule of NEED_RULES) {
    if (!rule.phrases.some((p) => hasPhrase(folded, p))) continue;
    const isGift = rule.phrases === GIFT;
    if (isGift && giftHandled) continue;
    if (rule.with && !rule.with.some((p) => hasPhrase(folded, p))) continue;
    if (isGift) giftHandled = true;
    for (const product of rule.products)
      if (!out.includes(product)) out.push(product);
  }
  return out.slice(0, max);
}
