import { Prisma } from '../../../generated/prisma/client.js';
import { type StoredVariant } from './product.includes.js';

export interface ProductSkuInput {
  id?: number;
  expectedStock?: number;
  value: string;
  price: number;
  stock: number;
  image?: string | null;
  optionRefs: { variantIndex: number; optionIndex: number }[];
}

export interface ProductVariantInput {
  name: string;
  options: { value: string }[];
}

export interface ProductCreateData {
  brandId?: number | null;
  isPublic: boolean;
  ownerId: number;
  name: string;
  description: string;
  /** Giá trị thuộc tính theo code của danh mục */
  attributes?: Record<string, string | number | boolean>;
  categoryIds: number[];
  variants: ProductVariantInput[];
  skus: ProductSkuInput[];
}

export interface ProductUpdateData {
  /** undefined: giữ nguyên; null: bỏ thương hiệu. */
  brandId?: number | null;
  isPublic?: boolean;
  moderationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  updatedById: number;
  name?: string;
  description?: string;
  attributes?: Record<string, string | number | boolean>;
  categoryIds?: number[];
  variants?: ProductVariantInput[];
  skus?: ProductSkuInput[];
}

export interface PublicProductFilters {
  brandId?: number;
  categoryIds?: number[];
  sellerId?: number;
  minPrice?: number;
  maxPrice?: number;
  keyword?: string;
  /** Tìm bằng AI: sản phẩm khớp ít nhất một cụm (mỗi cụm khớp như `keyword`). */
  anyKeywords?: string[];
  /** UC06: điểm đánh giá trung bình tối thiểu (1–5) */
  minRating?: number;
  /** Chỉ lấy các sản phẩm này (gợi ý AI, so sánh, tìm bằng ảnh trả về danh sách id). */
  ids?: number[];
  sortBy?: 'price' | 'createdAt';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  isFlashSale?: boolean;
  /** GĐ5.5: điều kiện lọc theo Product.attributes (Json) */
  attributes?: Prisma.ProductWhereInput[];
}

/** Gán id cho phân loại/lựa chọn mới, bắt đầu từ `start` (duy nhất trong sản phẩm). */
export function toStoredVariants(
  variants: ProductVariantInput[],
  start = 1,
): StoredVariant[] {
  let next = start;
  return variants.map((v) => ({
    id: next++,
    name: v.name,
    options: v.options.map((o) => ({ id: next++, value: o.value })),
  }));
}

/** optionIds[variantIndex][optionIndex] */
export function optionIdMatrix(variants: StoredVariant[]): number[][] {
  return variants.map((v) => v.options.map((o) => o.id));
}
