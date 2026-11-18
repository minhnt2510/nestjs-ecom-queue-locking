import type { Prisma } from '../../../generated/prisma/client.js';

export type AttributeType = 'TEXT' | 'NUMBER' | 'SELECT' | 'BOOLEAN';

/** Định nghĩa thuộc tính của danh mục, lưu trong Category.attributes (thứ tự mảng = thứ tự hiển thị). */
export interface CategoryAttributeDef {
  code: string;
  name: string;
  type: AttributeType;
  options: string[];
  unit: string | null;
  required: boolean;
  filterable: boolean;
}

export type AttributeValue = string | number | boolean;

export function attributeDefs(json: Prisma.JsonValue): CategoryAttributeDef[] {
  if (!Array.isArray(json)) return [];
  return (json as unknown as Partial<CategoryAttributeDef>[])
    .filter((d) => d && typeof d.code === 'string')
    .map((d) => ({
      code: d.code!,
      name: d.name ?? d.code!,
      type: d.type ?? 'TEXT',
      options: Array.isArray(d.options) ? d.options.map(String) : [],
      unit: d.unit ?? null,
      required: !!d.required,
      filterable: d.filterable !== false,
    }));
}

/** Giá trị thuộc tính của sản phẩm (Product.attributes): { code: giá trị }. */
export function attributeValues(
  json: Prisma.JsonValue,
): Record<string, AttributeValue> {
  return json && typeof json === 'object' && !Array.isArray(json)
    ? (json as Record<string, AttributeValue>)
    : {};
}
