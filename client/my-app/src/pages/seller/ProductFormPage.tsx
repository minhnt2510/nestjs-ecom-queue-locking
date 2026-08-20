import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../../auth/AuthContext';
import {
  manageProductControllerCreate,
  manageProductControllerUpdate,
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useLanguageControllerFindAll,
  useManageProductControllerFindOne,
} from '../../api/hooks';
import type {
  ManageProductControllerCreateBody,
  ManageProductControllerCreateBodySkusItem,
  ManageProductControllerCreateBodyVariantsItem,
} from '../../api/hooks';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { SelectField } from '../../components/ui/SelectField';
import { pickName } from '../../lib/format';

interface VariantForm {
  name: string;
  optionsText: string;
}

interface SkuRow {
  value: string;
  price: string;
  stock: string;
  imagesText: string;
  optionRefs: { variantIndex: number; optionIndex: number }[];
}

function splitOptions(text: string): string[] {
  return text
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Tích Descartes các option → danh sách SKU mặc định. */
function buildSkus(variants: VariantForm[], price: string): SkuRow[] {
  const optionLists = variants
    .filter((v) => v.name.trim() && splitOptions(v.optionsText).length > 0)
    .map((v) => splitOptions(v.optionsText));

  if (optionLists.length === 0) {
    return [{ value: 'Mặc định', price, stock: '10', imagesText: '', optionRefs: [] }];
  }

  const result: { value: string; optionRefs: SkuRow['optionRefs'] }[] = [];
  const build = (depth: number, acc: string[], refs: SkuRow['optionRefs']) => {
    if (depth === optionLists.length) {
      result.push({ value: acc.join(' - '), optionRefs: [...refs] });
      return;
    }
    optionLists[depth].forEach((option, optionIndex) => {
      build(
        depth + 1,
        [...acc, option],
        [...refs, { variantIndex: depth, optionIndex }],
      );
    });
  };
  build(0, [], []);

  return result.map((c) => ({
    value: c.value,
    price,
    stock: '10',
    imagesText: '',
    optionRefs: c.optionRefs,
  }));
}

export function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const productId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const brandQuery = useBrandControllerFindAll({
    query: { select: (res) => res.data },
  });
  const categoryQuery = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });
  const languageQuery = useLanguageControllerFindAll({
    query: { select: (res) => res.data },
  });
  const productQuery = useManageProductControllerFindOne(productId, {
    query: { enabled: isEdit, select: (res) => res.data },
  });

  const viLangId = useMemo(() => {
    const list = languageQuery.data ?? [];
    return (
      list.find((l) => l.code === 'vi')?.id ??
      list[0]?.id ??
      2
    );
  }, [languageQuery.data]);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [brandId, setBrandId] = useState('');
  const [categoryIds, setCategoryIds] = useState<number[]>([]);
  const [basePrice, setBasePrice] = useState('');
  const [virtualPrice, setVirtualPrice] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [variants, setVariants] = useState<VariantForm[]>([]);
  const [skus, setSkus] = useState<SkuRow[]>([]);
  const [touched, setTouched] = useState(false);

  // Đổ dữ liệu sản phẩm khi sửa
  useEffect(() => {
    const product = productQuery.data;
    if (!product) return;
    setName(pickName(product.translations) ?? '');
    setDescription(
      product.translations.find((t) => t.language.code === 'vi')?.description ??
        '',
    );
    setBrandId(String(product.brandId));
    setCategoryIds(product.categories.map((c) => c.categoryId));
    setBasePrice(String(product.basePrice));
    setVirtualPrice(String(product.virtualPrice));
    setIsPublic(product.isPublic);

    const vMap = new Map(
      product.variants.map((v, i) => [
        v.id,
        { index: i, optionIndex: new Map(v.options.map((o, oi) => [o.id, oi])) },
      ]),
    );
    setVariants(
      product.variants.map((v) => ({
        name: v.name,
        optionsText: v.options.map((o) => o.value).join(', '),
      })),
    );
    setSkus(
      product.skus.map((s) => ({
        value: s.value,
        price: String(s.price),
        stock: String(s.stock),
        imagesText: ((s.images as string[]) ?? []).join('\n'),
        optionRefs: s.variantOptions.map((vo) => {
          const entry = vMap.get(vo.variantOption.variant.id);
          return {
            variantIndex: entry?.index ?? 0,
            optionIndex: entry?.optionIndex.get(vo.variantOption.id) ?? 0,
          };
        }),
      })),
    );
  }, [productQuery.data]);

  const activeVariants = variants.filter(
    (v) => v.name.trim() && splitOptions(v.optionsText).length > 0,
  );

  const regenerate = (nextVariants: VariantForm[]) => {
    setVariants(nextVariants);
    setSkus(buildSkus(nextVariants, virtualPrice || basePrice));
  };

  const updateVariant = (index: number, patch: Partial<VariantForm>) => {
    const next = variants.map((v, i) => (i === index ? { ...v, ...patch } : v));
    regenerate(next);
  };

  const addVariant = () => {
    setVariants((prev) => [...prev, { name: '', optionsText: '' }]);
  };

  const removeVariant = (index: number) => {
    regenerate(variants.filter((_, i) => i !== index));
  };

  const updateSku = (index: number, patch: Partial<SkuRow>) => {
    setSkus((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  };

  const createMutation = useMutation({
    mutationFn: (body: ManageProductControllerCreateBody) =>
      manageProductControllerCreate(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/manage/products'] });
      toast.success('Đã tạo sản phẩm');
      navigate('/seller/products');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: (body: ManageProductControllerCreateBody) =>
      manageProductControllerUpdate(productId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/manage/products'] });
      toast.success('Đã cập nhật sản phẩm');
      navigate('/seller/products');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = () => {
    setTouched(true);
    const priceBase = Number(basePrice);
    const priceVirtual = Number(virtualPrice);
    const brand = Number(brandId);

    if (!name.trim()) return;
    if (!brand) return;
    if (!(priceBase > 0) || !(priceVirtual > 0)) return;
    if (skus.length === 0) return;

    const variantsPayload: ManageProductControllerCreateBodyVariantsItem[] =
      activeVariants.map((v) => ({
        name: v.name.trim(),
        options: splitOptions(v.optionsText).map((value) => ({ value })),
      }));

    const skusPayload: ManageProductControllerCreateBodySkusItem[] = skus.map(
      (s) => ({
        value: s.value.trim() || 'Mặc định',
        price: Number(s.price) || priceVirtual,
        stock: Math.max(0, Math.floor(Number(s.stock) || 0)),
        images: s.imagesText
          .split(/\n|,/)
          .map((u) => u.trim())
          .filter(Boolean),
        optionRefs: s.optionRefs,
      }),
    );

    const body: ManageProductControllerCreateBody = {
      basePrice: priceBase,
      virtualPrice: priceVirtual,
      brandId: brand,
      isPublic,
      translations: [{ languageId: viLangId, name: name.trim(), description: description.trim() }],
      categoryIds,
      variants: variantsPayload,
      skus: skusPayload,
    };

    if (isEdit) {
      updateMutation.mutate(body);
    } else {
      createMutation.mutate(body);
    }
  };

  const busy = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6">
      <Link
        to="/seller/products"
        className="inline-flex items-center gap-2 text-sm font-medium text-ink-soft transition-colors hover:text-accent"
      >
        <ArrowLeft size={15} aria-hidden />
        Quay lại sản phẩm
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 className="page-title">
          {isEdit ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm mới'}
        </h1>
      </div>

      {isEdit && productQuery.isPending ? (
        <p className="mt-6 text-sm text-ink-soft">Đang tải sản phẩm…</p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          {/* thông tin cơ bản */}
          <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <h2 className="border-b border-line pb-2 text-sm font-bold text-ink">
              Thông tin cơ bản
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Field
                  label="Tên sản phẩm *"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  error={
                    touched && !name.trim() ? 'Vui lòng nhập tên sản phẩm' : undefined
                  }
                />
              </div>
              <div className="sm:col-span-2">
                <div className="field">
                  <label className="field-label" htmlFor="desc">
                    Mô tả
                  </label>
                  <textarea
                    id="desc"
                    className="input min-h-28 w-full resize-y"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                  <span className="field-helper" />
                </div>
              </div>
              <SelectField
                label="Thương hiệu *"
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                error={
                  touched && !brandId ? 'Chọn thương hiệu' : undefined
                }
              >
                <option value="">— Chọn thương hiệu —</option>
                {brandQuery.data?.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {pickName(brand.translations) ?? `Brand ${brand.id}`}
                  </option>
                ))}
              </SelectField>
              <div className="field">
                <span className="field-label">Danh mục</span>
                <div className="mt-1.5 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto">
                  {categoryQuery.data?.map((category) => {
                    const active = categoryIds.includes(category.id);
                    return (
                      <button
                        key={category.id}
                        type="button"
                        className={clsx(
                          'rounded-md border px-3 py-1.5 text-xs font-medium transition-colors',
                          active
                            ? 'border-accent bg-accent-soft font-semibold text-accent'
                            : 'border-line-strong text-ink hover:border-accent hover:text-accent',
                        )}
                        onClick={() =>
                          setCategoryIds((prev) =>
                            active
                              ? prev.filter((c) => c !== category.id)
                              : [...prev, category.id],
                          )
                        }
                      >
                        {pickName(category.translations) ?? `Danh mục ${category.id}`}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Field
                label="Giá gốc (₫) *"
                type="number"
                min={0}
                value={basePrice}
                onChange={(e) => setBasePrice(e.target.value)}
                error={
                  touched && !(Number(basePrice) > 0)
                    ? 'Nhập giá gốc > 0'
                    : undefined
                }
              />
              <Field
                label="Giá bán (₫) *"
                type="number"
                min={0}
                value={virtualPrice}
                onChange={(e) => setVirtualPrice(e.target.value)}
                error={
                  touched && !(Number(virtualPrice) > 0)
                    ? 'Nhập giá bán > 0'
                    : undefined
                }
              />
              <div className="flex items-center gap-3 sm:col-span-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={isPublic}
                  onClick={() => setIsPublic((v) => !v)}
                  className={clsx(
                    'relative h-6 w-11 rounded-full transition-colors',
                    isPublic ? 'bg-accent' : 'bg-line-strong',
                  )}
                >
                  <span
                    className={clsx(
                      'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
                      isPublic ? 'left-[1.4rem]' : 'left-0.5',
                    )}
                  />
                </button>
                <span className="text-sm text-ink-soft">
                  {isPublic ? (
                    <>
                      <span className="font-semibold text-success">Đang bán</span>{' '}
                      — khách có thể thấy sản phẩm
                    </>
                  ) : (
                    <>
                      <span className="font-semibold text-ink-soft">Tạm ẩn</span>{' '}
                      — chỉ mình bạn thấy
                    </>
                  )}
                </span>
              </div>
            </div>
          </section>

          {/* phân loại */}
          <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-ink">
                Phân loại (màu sắc, dung lượng…)
              </h2>
              <Button
                variant="ghost"
                onClick={addVariant}
                disabled={variants.length >= 3}
              >
                <Plus size={14} aria-hidden />
                Thêm phân loại
              </Button>
            </div>
            <p className="mt-1 text-xs text-ink-soft">
              Mỗi phân loại tạo một nhóm lựa chọn. SKU sẽ được sinh tự động từ
              tổ hợp các lựa chọn.
            </p>

            {variants.length === 0 ? (
              <p className="mt-3 rounded-md bg-paper-emit px-3 py-3 text-xs text-ink-soft">
                Không có phân loại — sản phẩm có 1 phiên bản mặc định.
              </p>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {variants.map((variant, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 items-end gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_2fr_auto]"
                  >
                    <Field
                      label={`Tên phân loại ${index + 1}`}
                      placeholder="Ví dụ: Màu sắc"
                      value={variant.name}
                      onChange={(e) =>
                        updateVariant(index, { name: e.target.value })
                      }
                    />
                    <Field
                      label="Các lựa chọn (phân cách bằng dấu phẩy)"
                      placeholder="Đỏ, Xanh, Đen"
                      value={variant.optionsText}
                      onChange={(e) =>
                        updateVariant(index, { optionsText: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => removeVariant(index)}
                      aria-label="Xóa phân loại"
                    >
                      <Trash2 size={14} aria-hidden />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* SKU */}
          <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <h2 className="border-b border-line pb-2 text-sm font-bold text-ink">
              Phiên bản / Kho hàng ({skus.length})
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="tbl min-w-[46rem]">
                <thead>
                  <tr>
                    <th>Phiên bản</th>
                    <th>Giá (₫)</th>
                    <th>Tồn kho</th>
                    <th>Ảnh (mỗi URL 1 dòng)</th>
                  </tr>
                </thead>
                <tbody>
                  {skus.map((sku, index) => (
                    <tr key={index}>
                      <td>
                        <input
                          className="input"
                          value={sku.value}
                          onChange={(e) =>
                            updateSku(index, { value: e.target.value })
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="input tnum"
                          type="number"
                          min={0}
                          value={sku.price}
                          onChange={(e) =>
                            updateSku(index, { price: e.target.value })
                          }
                        />
                      </td>
                      <td>
                        <input
                          className="input tnum"
                          type="number"
                          min={0}
                          value={sku.stock}
                          onChange={(e) =>
                            updateSku(index, { stock: e.target.value })
                          }
                        />
                      </td>
                      <td>
                        <textarea
                          className="input min-h-14 w-full resize-y text-xs"
                          placeholder={'https://.../anh1.jpg\nhttps://.../anh2.jpg'}
                          value={sku.imagesText}
                          onChange={(e) =>
                            updateSku(index, { imagesText: e.target.value })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {touched && skus.some((s) => Number(s.stock) > 0 === false) && (
              <p className="mt-2 text-xs text-error">
                Tồn kho phải là số không âm.
              </p>
            )}
          </section>

          <div className="flex justify-end gap-3">
            <Link to="/seller/products" className="btn btn--ghost">
              Hủy
            </Link>
            <Button wide={false} loading={busy} onClick={submit}>
              <Save size={16} aria-hidden />
              {isEdit ? 'Lưu thay đổi' : 'Tạo sản phẩm'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
