import type { Prisma } from '../../../generated/prisma/client.js';

/**
 * GĐ5.6: phát hiện seller đổi "nội dung cần duyệt" — tên, mô tả, ảnh, danh mục.
 * Đổi giá, tồn, cân nặng, mã SKU… không tính (không phải duyệt lại).
 */
export interface ContentSnapshot {
  translations: Array<{
    languageId: number;
    name: string;
    description: string;
  }>;
  categoryIds: number[];
  /** Ảnh của các SKU còn bán, theo thứ tự SKU. */
  skuImages: string[][];
}

export interface ContentUpdate {
  translations?: Array<{
    languageId: number;
    name: string;
    description: string;
  }>;
  categoryIds?: number[];
  skuImages?: string[][];
}

const norm = (s: string) => s.trim().replace(/\s+/g, ' ');
const imageSet = (list: string[][]) =>
  [...new Set(list.flat())].sort().join('\n');

/** Trả các phần đã đổi (rỗng = không cần duyệt lại). */
export function contentChanges(
  before: ContentSnapshot,
  update: ContentUpdate,
): Array<'name' | 'description' | 'categories' | 'images'> {
  const changed = new Set<'name' | 'description' | 'categories' | 'images'>();
  for (const t of update.translations ?? []) {
    const cur = before.translations.find((x) => x.languageId === t.languageId);
    if (!cur || norm(cur.name) !== norm(t.name)) changed.add('name');
    if (!cur || norm(cur.description) !== norm(t.description))
      changed.add('description');
  }
  if (update.categoryIds !== undefined) {
    const a = [...new Set(before.categoryIds)].sort((x, y) => x - y).join(',');
    const b = [...new Set(update.categoryIds)].sort((x, y) => x - y).join(',');
    if (a !== b) changed.add('categories');
  }
  if (
    update.skuImages !== undefined &&
    imageSet(before.skuImages) !== imageSet(update.skuImages)
  )
    changed.add('images');
  return [...changed];
}

/**
 * GĐ5.5: đọc tham số lọc thuộc tính `id:giá trị;id:min-max` thành điều kiện Prisma (bỏ qua phần sai cú pháp).
 * Không biết kiểu thuộc tính nên ghép OR theo cột phù hợp với giá trị.
 */
export function parseAttributeFilter(
  raw?: string,
): Prisma.ProductAttributeValueWhereInput[] | undefined {
  if (!raw) return undefined;
  const out: Prisma.ProductAttributeValueWhereInput[] = [];
  for (const part of raw.split(';').slice(0, 10)) {
    const i = part.indexOf(':');
    if (i <= 0) continue;
    const attributeId = Number(part.slice(0, i));
    const v = part.slice(i + 1).trim();
    if (!Number.isInteger(attributeId) || attributeId <= 0 || !v) continue;
    const range = /^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/.exec(v);
    if (range) {
      out.push({
        attributeId,
        valueNumber: { gte: Number(range[1]), lte: Number(range[2]) },
      });
      continue;
    }
    const or: Prisma.ProductAttributeValueWhereInput[] = [
      { valueOption: { equals: v, mode: 'insensitive' } },
      { valueText: { equals: v, mode: 'insensitive' } },
    ];
    if (v === 'true' || v === 'false') or.push({ valueBool: v === 'true' });
    if (Number.isFinite(Number(v))) or.push({ valueNumber: Number(v) });
    out.push({ attributeId, OR: or });
  }
  return out.length ? out : undefined;
}
