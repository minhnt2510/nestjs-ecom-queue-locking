import type {
  CatalogControllerSkus200ItemsItem,
} from '@/api/hooks';
export type SkuRow = CatalogControllerSkus200ItemsItem;

export type Edit = { price?: number; stock?: number };

export type EditField = keyof Edit;

export const FIELD_LABEL: Record<string, string> = {
  price: 'Giá',
  stock: 'Tồn',
};

export const PAGE = 50;
