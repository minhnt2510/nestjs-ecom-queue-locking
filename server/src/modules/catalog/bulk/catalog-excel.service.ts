import { BadRequestException, Injectable } from '@nestjs/common';
import * as ExcelNS from 'exceljs';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { ProductService } from '../product/product.service.js';
import { CatalogService } from './catalog.service.js';
import {
  EXCEL_COLUMNS,
  MAX_IMPORT_ROWS,
  mapHeaders,
  parseRow,
  type ParsedCreate,
  type ParsedUpdate,
  type RawRow,
} from './catalog-excel.core.js';
import { toText } from '../../../common/utils/to-text.js';

// exceljs là gói CommonJS: lấy đúng đối tượng dù Node trả module qua `default` hay không.
const Excel =
  (ExcelNS as unknown as { default?: typeof ExcelNS }).default ?? ExcelNS;

const FIELD_VI: Record<string, string> = {
  price: 'Giá',
  stock: 'Tồn',
  lowStockThreshold: 'Ngưỡng',
  weightGram: 'Cân nặng',
  sellerSku: 'Mã SKU',
};

const HEADER_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FF1F2937' },
};
const NEW_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFFEF3C7' },
};
const ERROR_FILL = {
  type: 'pattern' as const,
  pattern: 'solid' as const,
  fgColor: { argb: 'FFFEE2E2' },
};

export interface ImportRowResult {
  row: number;
  kind: 'UPDATE' | 'CREATE' | 'ERROR';
  ok: boolean;
  label: string;
  errors: string[];
  changes: string[];
}

const cellText = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') {
    const o = v as {
      text?: string;
      richText?: Array<{ text: string }>;
      result?: unknown;
    };
    if (o.richText) return o.richText.map((t) => t.text).join('');
    if (o.text !== undefined) return String(o.text);
    if (o.result !== undefined) return toText(o.result);
    if (v instanceof Date) return v.toISOString();
  }
  return toText(v);
};

/**
 * Nhập/xuất catalog bằng Excel (GĐ5.1–5.2).
 * Xuất: mọi SKU còn bán của shop. Nhập: xem trước (không ghi) → áp (kiểm lại toàn bộ; còn lỗi thì không ghi gì).
 * Dòng sửa đi qua lưới sửa nhanh (sổ kho + nhật ký); dòng mới tạo sản phẩm dạng **nháp** qua ProductService (cùng kiểm tra với form).
 */
@Injectable()
export class CatalogExcelService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalog: CatalogService,
    private readonly products: ProductService,
  ) {}

  private sheet(wb: InstanceType<typeof Excel.Workbook>, name: string) {
    const ws = wb.addWorksheet(name);
    ws.columns = EXCEL_COLUMNS.map((c) => ({
      header: c.header,
      key: c.key,
      width: c.width,
    }));
    const head = ws.getRow(1);
    head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    head.fill = HEADER_FILL;
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    return ws;
  }

  private guide(wb: InstanceType<typeof Excel.Workbook>) {
    const g = wb.addWorksheet('Hướng dẫn');
    g.columns = [{ header: 'Hướng dẫn nhập catalog', key: 'a', width: 110 }];
    g.getRow(1).font = { bold: true };
    for (const line of [
      'Sửa SKU có sẵn: giữ cột "ID SKU", sửa Giá / Tồn kho / Ngưỡng sắp hết / Cân nặng / Mã SKU. Ô để trống ở Ngưỡng, Cân nặng, Mã SKU = xóa giá trị.',
      'Tồn kho là số tồn MỚI (đặt lại), được ghi vào sổ kho với lý do "Nhập từ Excel".',
      'Thêm sản phẩm mới: để trống "ID SKU" và "ID sản phẩm", điền Tên, Giá, Tồn kho, Thương hiệu (đúng tên trên sàn); Danh mục, Mô tả, Ảnh (URL cách nhau dấu |) không bắt buộc.',
      'Sản phẩm mới được tạo dạng NHÁP (chưa hiện trên sàn): vào Sản phẩm để xem lại, thêm phân loại rồi bỏ chọn "Lưu nháp".',
      'Không đổi tên tiêu đề cột. Số có thể viết 150000 hoặc 150.000. Tối đa 2.000 dòng mỗi lần.',
      'Khi nhập: hệ thống kiểm từng dòng trước; còn dòng lỗi thì không ghi dòng nào. Tải "file kết quả" để xem cột lỗi.',
    ])
      g.addRow({ a: line });
  }

  /** GĐ5.2 */
  async export(shopId: number) {
    const skus = await this.prisma.sKU.findMany({
      where: {
        deletedAt: null,
        product: { createdById: shopId, deletedAt: null },
      },
      orderBy: [{ productId: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        productId: true,
        value: true,
        sellerSku: true,
        price: true,
        stock: true,
        lowStockThreshold: true,
        weightGram: true,
        product: {
          select: {
            translations: {
              where: { deletedAt: null },
              orderBy: { languageId: 'asc' },
              take: 1,
              select: { name: true },
            },
          },
        },
      },
    });
    const wb = new Excel.Workbook();
    wb.creator = 'sàn.';
    const ws = this.sheet(wb, 'Catalog');
    for (const s of skus) {
      ws.addRow({
        skuId: s.id,
        productId: s.productId,
        name: s.product.translations[0]?.name ?? '',
        variant: s.value,
        sellerSku: s.sellerSku ?? '',
        price: s.price,
        stock: s.stock,
        lowStockThreshold: s.lowStockThreshold ?? '',
        weightGram: s.weightGram ?? '',
      });
    }
    this.guide(wb);
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  /** File mẫu trống (một dòng ví dụ sản phẩm mới). */
  async template() {
    const wb = new Excel.Workbook();
    const ws = this.sheet(wb, 'Catalog');
    const r = ws.addRow({
      name: 'Áo thun cotton cổ tròn',
      variant: 'Mặc định',
      sellerSku: 'AT-001',
      price: 150000,
      stock: 20,
      weightGram: 300,
      description: 'Mô tả sản phẩm…',
      brand: '(tên thương hiệu trên sàn)',
      category: '(tên danh mục)',
      images: 'https://…/1.jpg|https://…/2.jpg',
    });
    r.fill = NEW_FILL;
    this.guide(wb);
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  private async read(buffer: Buffer) {
    const wb = new Excel.Workbook();
    try {
      // Kiểu của exceljs khai `Buffer` riêng (ArrayBuffer); runtime nhận Buffer của Node.
      await wb.xlsx.load(buffer as unknown as ArrayBuffer);
    } catch {
      throw new BadRequestException(
        'Không đọc được file. Dùng file .xlsx xuất từ trang Catalog hoặc file mẫu.',
      );
    }
    const ws = wb.getWorksheet('Catalog') ?? wb.worksheets[0];
    if (!ws) throw new BadRequestException('File không có trang tính nào.');
    const headerRow = ws.getRow(1);
    const headers = EXCEL_COLUMNS.map((_, i) =>
      cellText(headerRow.getCell(i + 1).value),
    );
    // Cho phép cột đổi thứ tự: đọc tối đa 30 cột tiêu đề.
    const allHeaders: string[] = [];
    for (let i = 1; i <= 30; i++)
      allHeaders.push(cellText(headerRow.getCell(i).value));
    const { index, missing } = mapHeaders(
      allHeaders.some(Boolean) ? allHeaders : headers,
    );
    if (missing.length)
      throw new BadRequestException(`File thiếu cột: ${missing.join(', ')}`);
    const rows: Array<{ row: number; raw: RawRow }> = [];
    ws.eachRow({ includeEmpty: false }, (row, n) => {
      if (n === 1) return;
      const raw: RawRow = {};
      for (const c of EXCEL_COLUMNS) {
        const i = index[c.key];
        if (i !== undefined) raw[c.key] = cellText(row.getCell(i + 1).value);
      }
      rows.push({ row: n, raw });
    });
    if (rows.length > MAX_IMPORT_ROWS)
      throw new BadRequestException(
        `Tối đa ${MAX_IMPORT_ROWS} dòng mỗi lần (file có ${rows.length}).`,
      );
    return { wb, ws, rows };
  }

  /** Kiểm toàn bộ file với dữ liệu hiện tại (không ghi). */
  private async evaluate(shopId: number, buffer: Buffer) {
    const { wb, ws, rows } = await this.read(buffer);
    const parsed = rows
      .map((r) => parseRow(r.row, r.raw))
      .filter((p) => p.data || p.errors.length);
    const results: ImportRowResult[] = [];

    // Dòng sửa: dùng chung bộ kiểm của lưới sửa nhanh (tồn đặt lại tính theo tồn hiện tại).
    const updates = parsed.filter(
      (p): p is typeof p & { data: ParsedUpdate } => p.data?.kind === 'UPDATE',
    );
    const skuIds = [...new Set(updates.map((u) => u.data.skuId))];
    const current = skuIds.length
      ? await this.prisma.sKU.findMany({
          where: { id: { in: skuIds }, product: { createdById: shopId } },
          select: {
            id: true,
            stock: true,
            value: true,
            product: {
              select: {
                translations: {
                  where: { deletedAt: null },
                  take: 1,
                  select: { name: true },
                },
              },
            },
          },
        })
      : [];
    const stockOf = new Map(current.map((s) => [s.id, s.stock]));
    const labelOf = new Map(
      current.map((s) => [
        s.id,
        `${s.product.translations[0]?.name ?? ''} — ${s.value}`,
      ]),
    );
    const dupSku = new Set<number>();
    const seen = new Set<number>();
    for (const u of updates) {
      if (seen.has(u.data.skuId)) dupSku.add(u.data.skuId);
      seen.add(u.data.skuId);
    }
    const changes = updates
      .filter((u) => !dupSku.has(u.data.skuId))
      .map((u) => {
        const { kind: _k, ...rest } = u.data;
        return stockOf.has(u.data.skuId) && rest.stock !== undefined
          ? { ...rest, expectedStock: stockOf.get(u.data.skuId) }
          : rest;
      });
    type PreviewRow = {
      skuId: number;
      ok: boolean;
      errors: string[];
      diff: Array<{ field: string; before: unknown; after: unknown }>;
    };
    const previewRows: PreviewRow[] = changes.length
      ? (await this.catalog.preview(shopId, changes)).rows
      : [];
    const byId = new Map<number, PreviewRow>(
      previewRows.map((r) => [r.skuId, r] as const),
    );

    // Dòng mới: đối chiếu thương hiệu, danh mục, mã SKU trùng.
    const creates = parsed.filter(
      (p): p is typeof p & { data: ParsedCreate } => p.data?.kind === 'CREATE',
    );
    const [brands, categories, taken] = creates.length
      ? await Promise.all([
          this.prisma.brandTranslation.findMany({
            where: { deletedAt: null },
            select: { brandId: true, name: true },
          }),
          this.prisma.categoryTranslation.findMany({
            where: { deletedAt: null, category: { deletedAt: null } },
            select: { categoryId: true, name: true },
          }),
          this.prisma.sKU.findMany({
            where: {
              deletedAt: null,
              sellerSku: { not: null },
              product: { createdById: shopId, deletedAt: null },
            },
            select: { sellerSku: true },
          }),
        ])
      : [[], [], []];
    const lower = (s: string) => s.trim().toLowerCase();
    const takenSku = new Set(taken.map((t) => t.sellerSku!));
    const newSkus = new Set<string>();

    for (const p of parsed) {
      if (!p.data) {
        results.push({
          row: p.row,
          kind: 'ERROR',
          ok: false,
          label: '',
          errors: p.errors,
          changes: [],
        });
        continue;
      }
      if (p.data.kind === 'UPDATE') {
        const id = p.data.skuId;
        if (dupSku.has(id)) {
          results.push({
            row: p.row,
            kind: 'UPDATE',
            ok: false,
            label: `SKU #${id}`,
            errors: ['SKU xuất hiện nhiều dòng trong file'],
            changes: [],
          });
          continue;
        }
        const pr = byId.get(id);
        results.push({
          row: p.row,
          kind: 'UPDATE',
          ok: !!pr?.ok,
          label: labelOf.get(id) ?? `SKU #${id}`,
          errors: pr?.errors ?? ['SKU không thuộc shop'],
          changes: (pr?.diff ?? []).map(
            (d) =>
              `${FIELD_VI[d.field] ?? d.field}: ${toText(d.before ?? '—')} → ${toText(d.after ?? '—')}`,
          ),
        });
        continue;
      }
      const c = p.data;
      const errors: string[] = [];
      const brand = brands.find((b) => lower(b.name) === lower(c.brand));
      if (!brand) errors.push(`Không có thương hiệu "${c.brand}" trên sàn`);
      const category = c.category
        ? categories.find((x) => lower(x.name) === lower(c.category!))
        : null;
      if (c.category && !category)
        errors.push(`Không có danh mục "${c.category}"`);
      if (
        c.sellerSku &&
        (takenSku.has(c.sellerSku) || newSkus.has(c.sellerSku))
      )
        errors.push(`Mã SKU "${c.sellerSku}" đã dùng`);
      if (c.sellerSku) newSkus.add(c.sellerSku);
      results.push({
        row: p.row,
        kind: 'CREATE',
        ok: !errors.length,
        label: c.name,
        errors,
        changes: ['Tạo sản phẩm mới (nháp)'],
      });
      (c as ParsedCreate & { brandId?: number; categoryId?: number }).brandId =
        brand?.brandId;
      (
        c as ParsedCreate & { brandId?: number; categoryId?: number }
      ).categoryId = category?.categoryId;
    }
    results.sort((a, b) => a.row - b.row);
    return { wb, ws, results, changes, creates };
  }

  async preview(shopId: number, buffer: Buffer) {
    const { results } = await this.evaluate(shopId, buffer);
    return this.summary(results);
  }

  private summary(results: ImportRowResult[]) {
    return {
      rows: results,
      valid: results.length > 0 && results.every((r) => r.ok),
      updates: results.filter((r) => r.kind === 'UPDATE' && r.changes.length)
        .length,
      creates: results.filter((r) => r.kind === 'CREATE').length,
      errors: results.filter((r) => !r.ok).length,
    };
  }

  /** File kết quả: file người dùng gửi + cột "Kết quả", tô đỏ dòng lỗi. */
  async report(shopId: number, buffer: Buffer) {
    const { wb, ws, results } = await this.evaluate(shopId, buffer);
    const col = 31;
    ws.getRow(1).getCell(col).value = 'Kết quả kiểm tra';
    ws.getRow(1).getCell(col).font = { bold: true };
    for (const r of results) {
      const cell = ws.getRow(r.row).getCell(col);
      cell.value = r.ok
        ? r.kind === 'CREATE'
          ? 'OK — tạo mới (nháp)'
          : r.changes.length
            ? `OK — ${r.changes.join('; ')}`
            : 'Không đổi'
        : `LỖI: ${r.errors.join('; ')}`;
      if (!r.ok) ws.getRow(r.row).fill = ERROR_FILL;
    }
    return Buffer.from(await wb.xlsx.writeBuffer());
  }

  /** Áp: kiểm lại, còn lỗi thì không ghi; sửa SKU ghi một transaction, rồi tạo từng sản phẩm mới (nháp). */
  async apply(shopId: number, actorId: number, buffer: Buffer) {
    const { results, changes, creates } = await this.evaluate(shopId, buffer);
    const bad = results.filter((r) => !r.ok);
    if (!results.length)
      throw new BadRequestException('File không có dòng dữ liệu nào.');
    if (bad.length)
      throw new BadRequestException(
        `Còn ${bad.length} dòng lỗi (dòng ${bad
          .slice(0, 10)
          .map((r) => r.row)
          .join(', ')}${bad.length > 10 ? '…' : ''}). Chưa ghi gì.`,
      );
    const effective = changes.filter((c) => Object.keys(c).length > 1);
    const applied = effective.length
      ? (await this.catalog.apply(shopId, actorId, effective, 'Nhập từ Excel'))
          .applied
      : 0;
    const vi = await this.prisma.language.findFirst({
      where: { code: 'vi' },
      select: { id: true },
    });
    if (creates.length && !vi)
      throw new BadRequestException('Chưa có ngôn ngữ tiếng Việt trên sàn.');
    const created: number[] = [];
    for (const p of creates) {
      const c = p.data as ParsedCreate & {
        brandId: number;
        categoryId?: number;
      };
      const product = await this.products.create(
        {
          basePrice: c.price,
          virtualPrice: c.price,
          brandId: c.brandId,
          isPublic: false,
          isDraft: true,
          publishAt: null,
          translations: [
            { languageId: vi!.id, name: c.name, description: c.description },
          ],
          categoryIds: c.categoryId ? [c.categoryId] : [],
          variants: [],
          skus: [
            {
              value: c.variant,
              price: c.price,
              stock: c.stock,
              images: c.images,
              optionRefs: [],
              sellerSku: c.sellerSku,
              weightGram: c.weightGram,
              lowStockThreshold: c.lowStockThreshold,
            },
          ],
        },
        shopId,
      );
      if (product?.id) created.push(product.id);
    }
    return {
      updated: applied,
      created: created.length,
      createdProductIds: created,
    };
  }
}
