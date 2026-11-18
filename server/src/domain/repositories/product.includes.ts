import { Prisma } from '../../../generated/prisma/client.js';

/**
 * Phân loại của sản phẩm, lưu trong cột JSON `Product.variants`.
 * `id` của phân loại và của lựa chọn là duy nhất trong phạm vi một sản phẩm; `SKU.optionIds`
 * giữ id lựa chọn theo đúng thứ tự phân loại.
 */
export interface StoredVariant {
  id: number;
  name: string;
  options: Array<{ id: number; value: string }>;
}

export const getProductIncludes = () =>
  ({
    skus: { where: { deletedAt: null }, orderBy: { id: 'asc' } },
    brand: true,
    seller: {
      select: {
        id: true,
        name: true,
        avatar: true,
        shop: {
          select: {
            name: true,
            logo: true,
            vacationMode: true,
            pickupAddress: true,
            pickupProvinceCode: true,
          },
        },
      },
    },
  }) satisfies Prisma.ProductInclude;

type ProductRow = Prisma.ProductGetPayload<{
  include: ReturnType<typeof getProductIncludes>;
}>;

export function storedVariants(json: Prisma.JsonValue): StoredVariant[] {
  return Array.isArray(json) ? (json as unknown as StoredVariant[]) : [];
}

/**
 * Dựng lại `variants`, `skus[].variantOptions` và `categories` theo đúng hình dạng API cũ
 * (khi các phần này còn là bảng riêng), từ `Product.variants`, `SKU.optionIds`, `Product.categoryIds`.
 */
export async function hydrateProducts<T extends ProductRow>(
  db: Pick<Prisma.TransactionClient, 'category'>,
  rows: T[],
) {
  const categoryIds = [...new Set(rows.flatMap((p) => p.categoryIds))];
  const categories = categoryIds.length
    ? await db.category.findMany({
        where: { id: { in: categoryIds } },
        select: { id: true, name: true, parentId: true },
      })
    : [];
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  return rows.map((p) => {
    const stamps = { createdAt: p.createdAt, updatedAt: p.updatedAt };
    const variants = storedVariants(p.variants).map((v) => ({
      id: v.id,
      name: v.name,
      productId: p.id,
      ...stamps,
      options: v.options.map((o) => ({
        id: o.id,
        value: o.value,
        variantId: v.id,
        ...stamps,
      })),
    }));
    const optionById = new Map(
      variants.flatMap((v) =>
        v.options.map((o) => [o.id, { option: o, variant: v }] as const),
      ),
    );
    const { categoryIds: ownCategoryIds, ...product } = p;
    const live = p.skus.map((s) => s.price);
    return {
      ...product,
      /** Giá hiển thị = giá SKU thấp nhất đang bán */
      price: live.length ? Math.min(...live) : 0,
      variants,
      skus: p.skus.map(({ optionIds, ...sku }) => ({
        ...sku,
        variantOptions: optionIds.flatMap((optionId) => {
          const hit = optionById.get(optionId);
          if (!hit) return [];
          return [
            {
              skuId: sku.id,
              variantOptionId: optionId,
              variantOption: {
                id: hit.option.id,
                value: hit.option.value,
                variantId: hit.variant.id,
                variant: {
                  id: hit.variant.id,
                  name: hit.variant.name,
                  productId: p.id,
                },
              },
            },
          ];
        }),
      })),
      categories: ownCategoryIds.flatMap((categoryId) => {
        const category = categoryById.get(categoryId);
        return category ? [{ productId: p.id, categoryId, category }] : [];
      }),
    };
  });
}

export type ProductWithRelations = Awaited<
  ReturnType<typeof hydrateProducts<ProductRow>>
>[number];
