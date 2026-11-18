import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import {
  attributeDefs,
  attributeValues,
  type AttributeValue,
  type CategoryAttributeDef,
} from '../../../domain/catalog/category-attributes.js';
import {
  normalizeAttributeValue,
  reorderSuggestion,
  type AttributeValueInput,
} from './catalog.core.js';

/**
 * Phần tự động của catalog (GĐ5.5, 5.8):
 * - gợi ý số lượng cần nhập;
 * - giá trị thuộc tính theo danh mục (định nghĩa trong Category.attributes, giá trị trong Product.attributes theo code).
 * ⚠ v2: bỏ hẹn giờ đăng sản phẩm nháp và tự ẩn/hiện sản phẩm khi hết/có hàng.
 */
@Injectable()
export class CatalogAutomationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Gợi ý nhập hàng cho các SKU của shop (bán 14/30 ngày, đơn chưa hủy). */
  async reorderFor(shopId: number, skuIds: number[]) {
    if (!skuIds.length)
      return new Map<
        number,
        ReturnType<typeof reorderSuggestion> & {
          sold14: number;
          sold30: number;
        }
      >();
    const now = Date.now();
    const sold = async (days: number) => {
      const rows = await this.prisma.orderItem.groupBy({
        by: ['skuId'],
        where: {
          skuId: { in: skuIds },
          sku: { product: { sellerId: shopId } },
          order: {
            createdAt: { gte: new Date(now - days * 86_400_000) },
            status: { notIn: ['CANCELLED'] },
          },
        },
        _sum: { quantity: true },
      });
      return new Map(rows.map((r) => [r.skuId, r._sum.quantity ?? 0]));
    };
    const [s14, s30] = await Promise.all([sold(14), sold(30)]);
    const stocks = await this.prisma.sKU.findMany({
      where: { id: { in: skuIds } },
      select: { id: true, stock: true },
    });
    return new Map(
      stocks.map((s) => {
        const a = s14.get(s.id) ?? 0;
        const b = s30.get(s.id) ?? 0;
        return [
          s.id,
          { ...reorderSuggestion(s.stock, a, b), sold14: a, sold30: b },
        ];
      }),
    );
  }

  // ---------- GĐ5.5 ----------

  /** Định nghĩa thuộc tính của các danh mục; `id` chỉ để làm khóa hiển thị (code mới là khóa thật). */
  private async defsOf(categoryIds: number[]) {
    const cats = categoryIds.length
      ? await this.prisma.category.findMany({
          where: { id: { in: categoryIds } },
          select: { id: true, attributes: true },
          orderBy: { id: 'asc' },
        })
      : [];
    const seen = new Set<string>();
    const out: Array<
      CategoryAttributeDef & { id: number; categoryId: number }
    > = [];
    for (const c of cats)
      attributeDefs(c.attributes).forEach((d, i) => {
        if (seen.has(d.code)) return;
        seen.add(d.code);
        out.push({ ...d, id: c.id * 1000 + i + 1, categoryId: c.id });
      });
    return out;
  }

  /** Thuộc tính áp cho sản phẩm (theo các danh mục đang gắn) kèm giá trị hiện có. */
  async productAttributes(shopId: number, productId: number) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: shopId, deletedAt: null },
      select: { categoryIds: true, attributes: true },
    });
    if (!product)
      throw new NotFoundException('Không tìm thấy sản phẩm của shop.');
    const values = attributeValues(product.attributes);
    return (await this.defsOf(product.categoryIds)).map((d) => ({
      id: d.id,
      categoryId: d.categoryId,
      code: d.code,
      name: d.name,
      type: d.type,
      options: d.options,
      unit: d.unit,
      required: d.required,
      value: values[d.code] ?? null,
    }));
  }

  async saveProductAttributes(
    shopId: number,
    productId: number,
    values: Array<{ code: string; value: AttributeValueInput }>,
  ) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, sellerId: shopId, deletedAt: null },
      select: { categoryIds: true, attributes: true },
    });
    if (!product)
      throw new NotFoundException('Không tìm thấy sản phẩm của shop.');
    const defs = await this.defsOf(product.categoryIds);
    const next: Record<string, AttributeValue> = {
      ...attributeValues(product.attributes),
    };
    const errors: string[] = [];
    for (const { code, value } of values) {
      const def = defs.find((d) => d.code === code);
      if (!def) {
        errors.push(`Thuộc tính "${code}" không áp cho danh mục của sản phẩm`);
        continue;
      }
      const r = normalizeAttributeValue(def, value);
      if (!r.ok) {
        errors.push(r.error);
        continue;
      }
      if (r.clear) delete next[code];
      else
        next[code] = (r.data.valueOption ??
          r.data.valueText ??
          r.data.valueNumber ??
          r.data.valueBool) as AttributeValue;
    }
    for (const d of defs)
      if (d.required && next[d.code] === undefined)
        errors.push(`"${d.name}" là bắt buộc`);
    if (errors.length) throw new BadRequestException(errors.join('; '));
    await this.prisma.product.update({
      where: { id: productId },
      data: { attributes: next },
    });
    return this.productAttributes(shopId, productId);
  }

  /** Thuộc tính lọc được của một danh mục (cho bộ lọc phía người mua). */
  async filterableAttributes(categoryId: number) {
    return (await this.defsOf([categoryId]))
      .filter((d) => d.filterable)
      .map((d) => ({
        id: d.id,
        code: d.code,
        name: d.name,
        type: d.type,
        options: d.options,
        unit: d.unit,
      }));
  }
}
