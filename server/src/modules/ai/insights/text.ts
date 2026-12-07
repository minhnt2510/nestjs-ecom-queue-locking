/**
 * Xử lý văn bản tiếng Việt cho các tính năng AI của người mua (tóm tắt đánh giá, hỏi đáp, tìm kiếm ngữ nghĩa).
 * Hàm thuần: không truy vấn DB, không gọi AI.
 */
import { foldVietnamese } from '../core/shopping-needs.js';

export { foldVietnamese };

/** Từ quá phổ biến, không mang nghĩa khi so khớp. */
const STOP = new Set(
  (
    'va voi cua cho la thi ma nen cung rat qua lam nhieu it mot nhung cac nay do kia ay ' +
    'toi minh ban em anh chi shop co khong duoc bi se da dang roi nhe nha a o ve tu den tren duoi ' +
    'hay hoac neu khi luc nao gi sao the nhu vay hon nhat cai chiec san pham hang'
  ).split(' '),
);

/** Từ (đã bỏ dấu, viết thường), bỏ từ dừng và từ 1 ký tự. */
export function words(text: string): string[] {
  return foldVietnamese(text)
    .split(' ')
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** Từ đơn + cụm 2 từ liền nhau (tiếng Việt nhiều từ ghép: "dong goi", "giao hang"). */
export function terms(text: string): string[] {
  const w = foldVietnamese(text).split(' ').filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < w.length; i++) {
    if (w[i].length > 1 && !STOP.has(w[i])) out.push(w[i]);
    if (i + 1 < w.length && !(STOP.has(w[i]) && STOP.has(w[i + 1])))
      out.push(`${w[i]}_${w[i + 1]}`);
  }
  return out;
}

/** Tách câu, bỏ câu quá ngắn. */
export function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?…])\s+|\n+|•/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
}

/** Cắt gọn trích dẫn ở ranh giới từ. */
export function clip(text: string, max = 160): string {
  const t = text.trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}

/** Số dạng 1.250.000đ */
export const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')}đ`;
