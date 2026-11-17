import { Prisma } from '../../../generated/prisma/client.js';
import { type StoredVariant } from './product.includes.js';

export interface ProductSkuInput {
  id?: number;
  expectedStock?: number;
  value: string;
  price: number;
  stock: number;
  images: string[];
  optionRefs: { variantIndex: number; optionIndex: number }[];
  // GĐ1.11: thông tin vận hành của SKU
  sellerSku?: string | null;
  barcode?: string | null;
  weightGram?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  lowStockThreshold?: number | null;
}

export interface ProductTranslationInput {
  languageId: number;
  name: string;
  description: string;
}

export interface ProductVariantInput {
  name: string;
  options: { value: string }[];
}

export interface ProductCreateData {
  basePrice: number;
  virtualPrice: number;
  brandId: number;
  isPublic: boolean;
  isDraft?: boolean;
  publishAt?: Date | null;
  ownerId: number;
  brandName: string;
  categoryName: string;
  translations: ProductTranslationInput[];
  categoryIds: number[];
  variants: ProductVariantInput[];
  skus: ProductSkuInput[];
}

export interface ProductUpdateData {
  basePrice?: number;
  virtualPrice?: number;
  brandId?: number;
  isPublic?: boolean;
  moderationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  /** GĐ5.6 */
  isDraft?: boolean;
  publishAt?: Date | null;
  bumpContentVersion?: boolean;
  updatedById: number;
  brandName?: string;
  categoryName?: string;
  translations?: ProductTranslationInput[];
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
  /** UC06: điểm đánh giá trung bình tối thiểu (1–5) */
  minRating?: number;
  sortBy?: 'price' | 'createdAt';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
  isFlashSale?: boolean;
  /** GĐ5.5: điều kiện thuộc tính đã chuẩn hóa */
  attributes?: Prisma.ProductAttributeValueWhereInput[];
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
