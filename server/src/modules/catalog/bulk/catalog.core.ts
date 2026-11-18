/**
 * Lõi thuần của catalog (GĐ5): điểm hoàn thiện sản phẩm và kiểm từng dòng sửa nhanh.
 * Không phụ thuộc Nest/Prisma để test được độc lập.
 */

export interface CompletenessInput {
  name: string;
  description: string;
  categoryCount: number;
  skus: Array<{ image: string | null }>;
}

export interface CompletenessResult {
  score: number;
  missing: Array<{ key: string; label: string; points: number }>;
}

/** GĐ5.7: 100 điểm chia theo 4 tiêu chí; trả cả gợi ý cần bổ sung (điểm cao trước). */
export function completeness(p: CompletenessInput): CompletenessResult {
  const distinctImages = new Set(
    p.skus.map((s) => s.image).filter((x): x is string => !!x),
  ).size;
  const checks: Array<{
    key: string;
    label: string;
    points: number;
    ok: boolean;
  }> = [
    {
      key: 'images',
      label: 'Thêm đủ 3 ảnh sản phẩm trở lên',
      points: 30,
      ok: distinctImages >= 3,
    },
    {
      key: 'description',
      label: 'Viết mô tả từ 100 ký tự',
      points: 25,
      ok: p.description.trim().length >= 100,
    },
    {
      key: 'category',
      label: 'Gắn ít nhất một danh mục',
      points: 20,
      ok: p.categoryCount > 0,
    },
    {
      key: 'name',
      label: 'Đặt tên dài 10–120 ký tự',
      points: 25,
      ok: p.name.trim().length >= 10 && p.name.trim().length <= 120,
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
  deleted: boolean;
}

export interface SkuChange {
  skuId: number;
  price?: number;
  stock?: number;
  /** Tồn seller đang thấy khi sửa; bắt buộc nếu đổi tồn. */
  expectedStock?: number;
}

export type ChangeField = 'price' | 'stock';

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
 * tồn đã đổi so với lúc seller xem.
 */
export function previewChanges(
  changes: SkuChange[],
  current: Map<number, SkuCurrent>,
): ChangePreview[] {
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
