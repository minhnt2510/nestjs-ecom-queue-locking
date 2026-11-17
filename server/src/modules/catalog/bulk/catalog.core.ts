/**
 * Lõi thuần của catalog (GĐ5): điểm hoàn thiện sản phẩm và kiểm từng dòng sửa nhanh.
 * Không phụ thuộc Nest/Prisma để test được độc lập.
 */

export interface CompletenessInput {
  name: string;
  description: string;
  categoryCount: number;
  skus: Array<{
    images: unknown;
    weightGram: number | null;
    sellerSku: string | null;
  }>;
}

export interface CompletenessResult {
  score: number;
  missing: Array<{ key: string; label: string; points: number }>;
}

const imagesOf = (v: unknown): string[] =>
  Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];

/** GĐ5.7: 100 điểm chia theo 6 tiêu chí; trả cả gợi ý cần bổ sung (điểm cao trước). */
export function completeness(p: CompletenessInput): CompletenessResult {
  const distinctImages = new Set(p.skus.flatMap((s) => imagesOf(s.images)))
    .size;
  const checks: Array<{
    key: string;
    label: string;
    points: number;
    ok: boolean;
  }> = [
    {
      key: 'images',
      label: 'Thêm đủ 3 ảnh sản phẩm trở lên',
      points: 20,
      ok: distinctImages >= 3,
    },
    {
      key: 'description',
      label: 'Viết mô tả từ 100 ký tự',
      points: 20,
      ok: p.description.trim().length >= 100,
    },
    {
      key: 'weight',
      label: 'Nhập cân nặng cho mọi phân loại (để tính phí ship)',
      points: 20,
      ok: p.skus.length > 0 && p.skus.every((s) => (s.weightGram ?? 0) > 0),
    },
    {
      key: 'category',
      label: 'Gắn ít nhất một danh mục',
      points: 15,
      ok: p.categoryCount > 0,
    },
    {
      key: 'name',
      label: 'Đặt tên dài 10–120 ký tự',
      points: 15,
      ok: p.name.trim().length >= 10 && p.name.trim().length <= 120,
    },
    {
      key: 'sellerSku',
      label: 'Đặt mã SKU riêng cho mọi phân loại',
      points: 10,
      ok: p.skus.length > 0 && p.skus.every((s) => !!s.sellerSku?.trim()),
    },
  ];
  const score = checks.filter((c) => c.ok).reduce((n, c) => n + c.points, 0);
  const missing = checks
    .filter((c) => !c.ok)
    .map(({ key, label, points }) => ({ key, label, points }))
    .sort((a, b) => b.points - a.points);
  return { score, missing };
}

export interface SkuCurrent {
  id: number;
  price: number;
  stock: number;
  lowStockThreshold: number | null;
  weightGram: number | null;
  sellerSku: string | null;
  deleted: boolean;
}

export interface SkuChange {
  skuId: number;
  price?: number;
  stock?: number;
  /** Tồn seller đang thấy khi sửa; bắt buộc nếu đổi tồn. */
  expectedStock?: number;
  lowStockThreshold?: number | null;
  weightGram?: number | null;
  sellerSku?: string | null;
}

export type ChangeField =
  'price' | 'stock' | 'lowStockThreshold' | 'weightGram' | 'sellerSku';

export interface ChangePreview {
  skuId: number;
  ok: boolean;
  errors: string[];
  diff: Array<{
    field: ChangeField;
    before: number | string | null;
    after: number | string | null;
  }>;
}

/**
 * GĐ5.3: so dòng sửa với hiện trạng. Lỗi khi: SKU không thuộc shop/đã xóa, giá ≤ 0, tồn âm,
 * tồn đã đổi so với lúc seller xem, mã SKU trùng trong shop (`takenSellerSkus`: mã → skuId đang dùng).
 */
export function previewChanges(
  changes: SkuChange[],
  current: Map<number, SkuCurrent>,
  takenSellerSkus: Map<string, number>,
): ChangePreview[] {
  const seenSku = new Map<string, number>();
  return changes.map((c) => {
    const errors: string[] = [];
    const diff: ChangePreview['diff'] = [];
    const cur = current.get(c.skuId);
    if (!cur)
      return {
        skuId: c.skuId,
        ok: false,
        errors: ['SKU không thuộc shop'],
        diff,
      };
    if (cur.deleted)
      return { skuId: c.skuId, ok: false, errors: ['SKU đã ngừng bán'], diff };

    if (c.price !== undefined && c.price !== cur.price) {
      if (!Number.isInteger(c.price) || c.price <= 0)
        errors.push('Giá phải là số nguyên dương');
      diff.push({ field: 'price', before: cur.price, after: c.price });
    }
    if (c.stock !== undefined && c.stock !== cur.stock) {
      if (!Number.isInteger(c.stock) || c.stock < 0)
        errors.push('Tồn kho phải là số nguyên ≥ 0');
      if (c.expectedStock === undefined) errors.push('Thiếu tồn đang thấy');
      else if (c.expectedStock !== cur.stock)
        errors.push(
          `Tồn vừa đổi thành ${cur.stock} (đơn mới / người khác sửa), tải lại rồi sửa`,
        );
      diff.push({
        field: 'stock',
        before: c.expectedStock ?? cur.stock,
        after: c.stock,
      });
    }
    if (
      c.lowStockThreshold !== undefined &&
      c.lowStockThreshold !== cur.lowStockThreshold
    ) {
      if (
        c.lowStockThreshold !== null &&
        (!Number.isInteger(c.lowStockThreshold) || c.lowStockThreshold < 0)
      )
        errors.push('Ngưỡng sắp hết phải ≥ 0');
      diff.push({
        field: 'lowStockThreshold',
        before: cur.lowStockThreshold,
        after: c.lowStockThreshold,
      });
    }
    if (c.weightGram !== undefined && c.weightGram !== cur.weightGram) {
      if (
        c.weightGram !== null &&
        (!Number.isInteger(c.weightGram) ||
          c.weightGram <= 0 ||
          c.weightGram > 100_000)
      )
        errors.push('Cân nặng 1–100.000 g');
      diff.push({
        field: 'weightGram',
        before: cur.weightGram,
        after: c.weightGram,
      });
    }
    if (c.sellerSku !== undefined) {
      const next = c.sellerSku?.trim() || null;
      if (next !== cur.sellerSku) {
        if (next) {
          const owner = takenSellerSkus.get(next);
          if (owner !== undefined && owner !== c.skuId)
            errors.push(`Mã SKU "${next}" đã dùng cho SKU #${owner}`);
          const dup = seenSku.get(next);
          if (dup !== undefined && dup !== c.skuId)
            errors.push(`Mã SKU "${next}" bị lặp trong lần sửa này`);
          seenSku.set(next, c.skuId);
          if (next.length > 64) errors.push('Mã SKU tối đa 64 ký tự');
        }
        diff.push({ field: 'sellerSku', before: cur.sellerSku, after: next });
      }
    }
    return { skuId: c.skuId, ok: errors.length === 0, errors, diff };
  });
}

/**
 * GĐ5.8: gợi ý số lượng cần nhập (thống kê, không dùng AI).
 * Tốc độ bán/ngày lấy theo 14 ngày gần nhất nếu đã bán, không thì theo 30 ngày; đủ hàng cho
 * `coverDays` ngày bán + `leadDays` ngày chờ hàng về, trừ tồn hiện có. Không bán gì thì không gợi ý.
 */
export function reorderSuggestion(
  stock: number,
  sold14: number,
  sold30: number,
  opts: { coverDays?: number; leadDays?: number } = {},
): { dailyRate: number; daysLeft: number | null; suggest: number } {
  const coverDays = opts.coverDays ?? 14;
  const leadDays = opts.leadDays ?? 3;
  const dailyRate = sold14 > 0 ? sold14 / 14 : sold30 / 30;
  if (dailyRate <= 0) return { dailyRate: 0, daysLeft: null, suggest: 0 };
  const need = Math.ceil(dailyRate * (coverDays + leadDays));
  return {
    dailyRate: Math.round(dailyRate * 100) / 100,
    daysLeft: Math.floor(stock / dailyRate),
    suggest: Math.max(0, need - stock),
  };
}

export interface AttributeDef {
  id: number;
  code: string;
  name: string;
  type: 'TEXT' | 'NUMBER' | 'SELECT' | 'BOOLEAN';
  options: unknown;
  required: boolean;
}

export type AttributeValueInput = string | number | boolean | null;

/** GĐ5.5: kiểm và chuẩn hóa giá trị thuộc tính theo kiểu; trả cột cần ghi hoặc lỗi. */
export function normalizeAttributeValue(
  def: AttributeDef,
  value: AttributeValueInput,
):
  | { ok: true; clear: true }
  | {
      ok: true;
      clear: false;
      data: {
        valueText: string | null;
        valueNumber: number | null;
        valueOption: string | null;
        valueBool: boolean | null;
      };
    }
  | { ok: false; error: string } {
  const empty =
    value === null ||
    value === '' ||
    (typeof value === 'string' && !value.trim());
  if (empty)
    return def.required
      ? { ok: false, error: `"${def.name}" là bắt buộc` }
      : { ok: true, clear: true };
  const base = {
    valueText: null,
    valueNumber: null,
    valueOption: null,
    valueBool: null,
  };
  switch (def.type) {
    case 'TEXT': {
      const t = String(value).trim();
      if (t.length > 200)
        return { ok: false, error: `"${def.name}" tối đa 200 ký tự` };
      return { ok: true, clear: false, data: { ...base, valueText: t } };
    }
    case 'NUMBER': {
      const n =
        typeof value === 'number'
          ? value
          : Number(String(value).replace(',', '.'));
      if (!Number.isFinite(n))
        return { ok: false, error: `"${def.name}" phải là số` };
      return { ok: true, clear: false, data: { ...base, valueNumber: n } };
    }
    case 'BOOLEAN': {
      const b =
        typeof value === 'boolean'
          ? value
          : ['true', '1', 'có', 'co', 'yes'].includes(
                String(value).trim().toLowerCase(),
              )
            ? true
            : ['false', '0', 'không', 'khong', 'no'].includes(
                  String(value).trim().toLowerCase(),
                )
              ? false
              : null;
      if (b === null)
        return { ok: false, error: `"${def.name}" chỉ nhận Có/Không` };
      return { ok: true, clear: false, data: { ...base, valueBool: b } };
    }
    case 'SELECT': {
      const options = Array.isArray(def.options) ? def.options.map(String) : [];
      const v = String(value).trim();
      const hit = options.find((o) => o.toLowerCase() === v.toLowerCase());
      if (!hit)
        return {
          ok: false,
          error: `"${def.name}" chỉ nhận: ${options.join(', ') || '(chưa khai báo lựa chọn)'}`,
        };
      return { ok: true, clear: false, data: { ...base, valueOption: hit } };
    }
  }
}
