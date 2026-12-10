/**
 * Tách từ khóa tìm kiếm thành các từ (tối đa 6, bỏ trùng, không phân biệt hoa thường).
 * Mỗi từ được so với tên sản phẩm, tên danh mục, tên thương hiệu (xem ProductRepository.findAllPublic).
 */
export function keywordTerms(keyword: string | null | undefined): string[] {
  if (!keyword) return [];
  const out: string[] = [];
  for (const raw of keyword.normalize('NFC').split(/\s+/)) {
    const term = raw.trim();
    if (!term) continue;
    if (out.some((t) => t.toLowerCase() === term.toLowerCase())) continue;
    out.push(term);
    if (out.length === 6) break;
  }
  return out;
}

/** Mẫu regex Postgres (~*) khớp nguyên từ: "áo" không khớp "bao", "quần" không khớp "quầng". */
export function wholeWordPattern(term: string): string {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return `(^|[^[:alnum:]_])${escaped}([^[:alnum:]_]|$)`;
}
