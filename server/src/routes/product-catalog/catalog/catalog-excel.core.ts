/**
 * GĐ5.1–5.2: cột của file Excel catalog và kiểm từng dòng (thuần, test được độc lập).
 * Một file dùng cho cả xuất và nhập: dòng có `ID SKU` là sửa SKU có sẵn; dòng trống `ID SKU`
 * mà có tên là tạo sản phẩm mới (1 phân loại "Mặc định", lưu dạng nháp để seller xem lại).
 */
export const EXCEL_COLUMNS = [
  { key: 'skuId', header: 'ID SKU', width: 9 },
  { key: 'productId', header: 'ID sản phẩm', width: 11 },
  { key: 'name', header: 'Tên sản phẩm', width: 36 },
  { key: 'variant', header: 'Phân loại', width: 22 },
  { key: 'sellerSku', header: 'Mã SKU', width: 16 },
  { key: 'price', header: 'Giá (đ)', width: 13 },
  { key: 'stock', header: 'Tồn kho', width: 10 },
  { key: 'lowStockThreshold', header: 'Ngưỡng sắp hết', width: 14 },
  { key: 'weightGram', header: 'Cân nặng (g)', width: 12 },
  { key: 'description', header: 'Mô tả (sản phẩm mới)', width: 36 },
  { key: 'brand', header: 'Thương hiệu (sản phẩm mới)', width: 22 },
  { key: 'category', header: 'Danh mục (sản phẩm mới)', width: 22 },
  { key: 'images', header: 'Ảnh — URL cách nhau | (sản phẩm mới)', width: 40 },
] as const;

export type ExcelKey = (typeof EXCEL_COLUMNS)[number]['key'];
export type RawRow = Partial<Record<ExcelKey, string>>;

export const MAX_IMPORT_ROWS = 2000;

const int = (s: string | undefined): number | null | undefined => {
  if (s === undefined) return undefined;
  const t = s.replace(/[.\s,đ₫]/g, '');
  if (t === '') return null;
  return /^-?\d+$/.test(t) ? Number(t) : NaN;
};

/** Ghép tiêu đề cột (không phân biệt hoa thường/khoảng trắng) → khóa. Trả cột bắt buộc còn thiếu. */
export function mapHeaders(headers: string[]): {
  index: Partial<Record<ExcelKey, number>>;
  missing: string[];
} {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const index: Partial<Record<ExcelKey, number>> = {};
  headers.forEach((h, i) => {
    const col = EXCEL_COLUMNS.find((c) => norm(c.header) === norm(h ?? ''));
    if (col) index[col.key] = i;
  });
  const required: ExcelKey[] = ['skuId', 'name', 'price', 'stock'];
  return {
    index,
    missing: required
      .filter((k) => index[k] === undefined)
      .map((k) => EXCEL_COLUMNS.find((c) => c.key === k)!.header),
  };
}

export interface ParsedUpdate {
  kind: 'UPDATE';
  skuId: number;
  price?: number;
  stock?: number;
  lowStockThreshold?: number | null;
  weightGram?: number | null;
  sellerSku?: string | null;
}
export interface ParsedCreate {
  kind: 'CREATE';
  name: string;
  variant: string;
  description: string;
  brand: string;
  category: string | null;
  price: number;
  stock: number;
  lowStockThreshold: number | null;
  weightGram: number | null;
  sellerSku: string | null;
  images: string[];
}
export type ParsedRow = {
  row: number;
  errors: string[];
  data: ParsedUpdate | ParsedCreate | null;
};

/** Kiểm định dạng một dòng (chưa đối chiếu DB: SKU có thuộc shop, thương hiệu có tồn tại… làm ở service). */
export function parseRow(rowNumber: number, r: RawRow): ParsedRow {
  const errors: string[] = [];
  const empty = Object.values(r).every((v) => !v || !v.trim());
  if (empty) return { row: rowNumber, errors: [], data: null };
  const skuId = int(r.skuId);
  const price = int(r.price);
  const stock = int(r.stock);
  const threshold = int(r.lowStockThreshold);
  const weight = int(r.weightGram);
  const sellerSku =
    r.sellerSku === undefined ? undefined : r.sellerSku.trim() || null;
  if (
    Number.isNaN(price) ||
    (price !== null && price !== undefined && price <= 0)
  )
    errors.push('Giá phải là số nguyên > 0');
  if (
    Number.isNaN(stock) ||
    (stock !== null && stock !== undefined && stock < 0)
  )
    errors.push('Tồn kho phải là số nguyên ≥ 0');
  if (
    Number.isNaN(threshold) ||
    (threshold !== null && threshold !== undefined && threshold < 0)
  )
    errors.push('Ngưỡng sắp hết phải ≥ 0');
  if (
    Number.isNaN(weight) ||
    (weight !== null &&
      weight !== undefined &&
      (weight <= 0 || weight > 100_000))
  )
    errors.push('Cân nặng 1–100.000 g');
  if (sellerSku && sellerSku.length > 64) errors.push('Mã SKU tối đa 64 ký tự');

  if (skuId !== null && skuId !== undefined) {
    if (Number.isNaN(skuId) || skuId <= 0)
      return { row: rowNumber, errors: ['ID SKU không hợp lệ'], data: null };
    if (errors.length) return { row: rowNumber, errors, data: null };
    const u: ParsedUpdate = { kind: 'UPDATE', skuId };
    if (typeof price === 'number') u.price = price;
    if (typeof stock === 'number') u.stock = stock;
    if (threshold !== undefined)
      u.lowStockThreshold = threshold as number | null;
    if (weight !== undefined) u.weightGram = weight as number | null;
    if (sellerSku !== undefined) u.sellerSku = sellerSku;
    return { row: rowNumber, errors, data: u };
  }

  const name = (r.name ?? '').trim();
  const brand = (r.brand ?? '').trim();
  if (name.length < 2 || name.length > 200)
    errors.push('Sản phẩm mới cần tên 2–200 ký tự');
  if (typeof price !== 'number') errors.push('Sản phẩm mới cần giá');
  if (typeof stock !== 'number') errors.push('Sản phẩm mới cần tồn kho');
  if (!brand) errors.push('Sản phẩm mới cần thương hiệu');
  const images = (r.images ?? '')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  const badImage = images.find((u) => !/^https?:\/\/\S+$/i.test(u));
  if (badImage) errors.push(`Ảnh không phải URL: ${badImage.slice(0, 60)}`);
  if (images.length > 9) errors.push('Tối đa 9 ảnh');
  if (errors.length) return { row: rowNumber, errors, data: null };
  return {
    row: rowNumber,
    errors,
    data: {
      kind: 'CREATE',
      name,
      variant: (r.variant ?? '').trim() || 'Mặc định',
      description: (r.description ?? '').trim(),
      brand,
      category: (r.category ?? '').trim() || null,
      price: price as number,
      stock: stock as number,
      lowStockThreshold: (threshold ?? null) as number | null,
      weightGram: (weight ?? null) as number | null,
      sellerSku: sellerSku ?? null,
      images,
    },
  };
}
