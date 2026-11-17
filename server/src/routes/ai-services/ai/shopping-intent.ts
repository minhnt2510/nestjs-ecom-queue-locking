/**
 * Ghép ý định tìm kiếm do luật trích (từ khóa quen thuộc, khoảng giá) với ý định do AI hiểu câu hỏi
 * (từ liên quan, danh mục thật của sàn). Hàm thuần để unit test.
 */

export interface SearchIntent {
  keywords: string[];
  categories: string[];
  minPrice?: number;
  maxPrice?: number;
}

const MAX_PRICE = 10_000_000_000;

function cleanPrice(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return Number.isFinite(n) && n > 0 && n < MAX_PRICE
    ? Math.round(n)
    : undefined;
}

/** Chuẩn hóa JSON AI trả về; danh mục chỉ giữ tên có thật trong `knownCategories` (không phân biệt hoa thường). */
export function sanitizeAiIntent(
  raw: unknown,
  knownCategories: string[],
): SearchIntent | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const words = (v: unknown, max: number) =>
    Array.isArray(v)
      ? [
          ...new Set(
            v
              .filter((x): x is string => typeof x === 'string')
              .map((x) => x.trim())
              .filter((x) => x.length >= 2 && x.length <= 40),
          ),
        ].slice(0, max)
      : [];
  const byLower = new Map(knownCategories.map((c) => [c.toLowerCase(), c]));
  const categories = words(r.categories, 5)
    .map((c) => byLower.get(c.toLowerCase()))
    .filter((c): c is string => !!c);
  let minPrice = cleanPrice(r.minPrice);
  let maxPrice = cleanPrice(r.maxPrice);
  if (minPrice && maxPrice && minPrice > maxPrice)
    [minPrice, maxPrice] = [maxPrice, minPrice];
  const keywords = words(r.keywords, 8);
  if (!keywords.length && !categories.length && !minPrice && !maxPrice)
    return null;
  return { keywords, categories, minPrice, maxPrice };
}

/** Giá do luật đọc được từ câu chữ được ưu tiên (chính xác hơn); AI bổ sung từ khóa và danh mục. */
export function mergeIntent(
  rule: { keywords: string[]; minPrice?: number; maxPrice?: number },
  ai: SearchIntent | null,
): SearchIntent {
  if (!ai)
    return {
      keywords: [...rule.keywords],
      categories: [],
      minPrice: rule.minPrice,
      maxPrice: rule.maxPrice,
    };
  return {
    keywords: [...new Set([...ai.keywords, ...rule.keywords])],
    categories: ai.categories,
    minPrice: rule.minPrice ?? ai.minPrice,
    maxPrice: rule.maxPrice ?? ai.maxPrice,
  };
}

const normalize = (s: string) =>
  s.toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();

/** Thương hiệu có thật xuất hiện trong câu tìm kiếm (ưu tiên tên dài hơn, vd. "Xiaomi Redmi" trước "Xiaomi"). */
export function findBrandInQuery<T extends { id: number; name: string }>(
  query: string,
  brands: T[],
): T | null {
  const q = ` ${normalize(query)} `;
  const sorted = [...brands]
    .filter((b) => b.name.trim().length >= 2)
    .sort((a, b) => b.name.length - a.name.length);
  return sorted.find((b) => q.includes(` ${normalize(b.name)} `)) ?? null;
}

/**
 * Bỏ khỏi từ khóa những cụm đã thành bộ lọc (tên danh mục, tên thương hiệu) để không lọc hai lần:
 * "điện thoại Samsung" + danh mục Điện thoại + thương hiệu Samsung → không còn từ khóa.
 */
export function stripFilterTerms(
  keywords: string[],
  terms: Array<string | null | undefined>,
): string[] {
  const escape = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = terms
    .filter((t): t is string => !!t?.trim())
    .map(
      (t) =>
        new RegExp(
          ` ${escape(t.normalize('NFC').replace(/\s+/g, ' ').trim())} `,
          'giu',
        ),
    );
  const out: string[] = [];
  for (const k of keywords) {
    let v = ` ${k.normalize('NFC').replace(/\s+/g, ' ').trim()} `;
    for (const re of patterns) v = v.replace(re, ' ');
    const cleaned = v.replace(/\s+/g, ' ').trim();
    if (
      cleaned.length >= 2 &&
      !out.some((o) => normalize(o) === normalize(cleaned))
    )
      out.push(cleaned);
  }
  return out;
}
