/**
 * Dựng `Product.variants` (JSON) cho script seed: id phân loại/lựa chọn tăng dần trong sản phẩm,
 * kèm hàm tra id lựa chọn để gán `SKU.optionIds`.
 */
export interface StoredVariant {
  id: number;
  name: string;
  options: Array<{ id: number; value: string }>;
}

export function buildVariants(
  defs: Array<{ name: string; options: string[] }>,
) {
  let next = 1;
  const variants: StoredVariant[] = defs.map((d) => ({
    id: next++,
    name: d.name,
    options: d.options.map((value) => ({ id: next++, value })),
  }));
  const optionId = (variantName: string, value: string) =>
    variants
      .find((v) => v.name === variantName)
      ?.options.find((o) => o.value === value)?.id;
  return { variants, optionId };
}
