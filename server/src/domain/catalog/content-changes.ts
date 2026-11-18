import type { Prisma } from '../../../generated/prisma/client.js';

/**
 * GĐ5.6: phát hiện seller đổi "nội dung cần duyệt" — tên, mô tả, ảnh, danh mục.
 * Đổi giá, tồn… không tính (không phải duyệt lại).
 */
export interface ContentSnapshot {
  name: string;
  description: string;
  categoryIds: number[];
  /** Ảnh của các SKU còn bán, theo thứ tự SKU. */
  skuImages: Array<string | null>;
}

export interface ContentUpdate {
  name?: string;
  description?: string;
  categoryIds?: number[];
  skuImages?: Array<string | null | undefined>;
}

const norm = (s: string) => s.trim().replace(/\s+/g, ' ');
const imageSet = (list: Array<string | null | undefined>) =>
  [...new Set(list.filter((x): x is string => !!x))].sort().join('\n');

/** Trả các phần đã đổi (rỗng = không cần duyệt lại). */
export function contentChanges(
  before: ContentSnapshot,
  update: ContentUpdate,
): Array<'name' | 'description' | 'categories' | 'images'> {
  const changed = new Set<'name' | 'description' | 'categories' | 'images'>();
  if (update.name !== undefined && norm(update.name) !== norm(before.name))
    changed.add('name');
  if (
    update.description !== undefined &&
    norm(update.description) !== norm(before.description)
  )
    changed.add('description');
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
 * GĐ5.5: đọc tham số lọc thuộc tính `code:giá trị;code:min-max` thành điều kiện trên Product.attributes (Json).
 * Không biết kiểu thuộc tính nên ghép OR theo kiểu giá trị phù hợp.
 */
export function parseAttributeFilter(
  raw?: string,
): Prisma.ProductWhereInput[] | undefined {
  if (!raw) return undefined;
  const out: Prisma.ProductWhereInput[] = [];
  for (const part of raw.split(';').slice(0, 10)) {
    const i = part.indexOf(':');
    if (i <= 0) continue;
    const code = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (!/^[a-z][a-z0-9_]{0,49}$/.test(code) || !v) continue;
    const range = /^(-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)$/.exec(v);
    if (range) {
      out.push({
        AND: [
          { attributes: { path: [code], gte: Number(range[1]) } },
          { attributes: { path: [code], lte: Number(range[2]) } },
        ],
      });
      continue;
    }
    const or: Prisma.ProductWhereInput[] = [
      { attributes: { path: [code], equals: v } },
    ];
    if (v === 'true' || v === 'false')
      or.push({ attributes: { path: [code], equals: v === 'true' } });
    if (Number.isFinite(Number(v)))
      or.push({ attributes: { path: [code], equals: Number(v) } });
    out.push({ OR: or });
  }
  return out.length ? out : undefined;
}
