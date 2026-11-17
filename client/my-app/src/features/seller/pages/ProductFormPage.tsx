import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  manageProductControllerCreate,
  manageProductControllerUpdate,
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useLanguageControllerFindAll,
  useManageProductControllerFindOne,
} from '../../../api/hooks';
import type {
  ManageProductControllerCreateBody,
  ManageProductControllerCreateBodySkusItem,
  ManageProductControllerCreateBodyVariantsItem,
  ManageProductControllerUpdateBody,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { SelectField } from '../../../shared/ui/SelectField';
import { pickName } from '../../../shared/lib/format';
import { ProductAttributesEditor } from '../components/ProductAttributesEditor';

interface VariantForm {
  name: string;
  optionsText: string;
}

interface SkuRow {
  id?: number;
  expectedStock?: number;
  value: string;
  price: string;
  stock: string;
  imagesText: string;
  optionRefs: { variantIndex: number; optionIndex: number }[];
  /** GĐ1.12: thông tin vận hành (chuỗi trong form, rỗng = chưa đặt). */
  ops?: SkuOps;
}

interface SkuOps {
  sellerSku: string;
  barcode: string;
  weightGram: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  lowStockThreshold: string;
}

const EMPTY_OPS: SkuOps = {
  sellerSku: '',
  barcode: '',
  weightGram: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  lowStockThreshold: '',
};

const toText = (v: number | string | null | undefined) => (v === null || v === undefined ? '' : String(v));

/** Chuỗi trong form → số nguyên dương hoặc null (bỏ trống). */
function toIntOrNull(text: string, min: number): number | null {
  const t = text.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= min ? n : null;
}

function opsPayload(ops: SkuOps | undefined) {
  const o = ops ?? EMPTY_OPS;
  return {
    sellerSku: o.sellerSku.trim() || null,
    barcode: o.barcode.trim() || null,
    weightGram: toIntOrNull(o.weightGram, 1),
    lengthCm: toIntOrNull(o.lengthCm, 1),
    widthCm: toIntOrNull(o.widthCm, 1),
    heightCm: toIntOrNull(o.heightCm, 1),
    lowStockThreshold: toIntOrNull(o.lowStockThreshold, 0),
  };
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
    return [{ value: 'Mặc định', price, stock: '0', imagesText: '', optionRefs: [] }];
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
    stock: '0',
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
  // GĐ5.6: nháp + hẹn giờ đăng (giờ địa phương, input datetime-local)
  const [isDraft, setIsDraft] = useState(false);
  const [publishAt, setPublishAt] = useState('');
  const [variants, setVariants] = useState<VariantForm[]>([]);
  const [appliedVariants, setAppliedVariants] = useState<VariantForm[]>([]);
  const [skus, setSkus] = useState<SkuRow[]>(() => buildSkus([], ''));
  const [variantsChanged, setVariantsChanged] = useState(false);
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
    setIsDraft(!!product.isDraft);
    setPublishAt(product.publishAt ? toLocalInput(product.publishAt) : '');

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
    setAppliedVariants(product.variants.map((v) => ({ name: v.name, optionsText: v.options.map((o) => o.value).join(', ') })));
    setSkus(
      product.skus.map((s) => ({
        id: s.id,
        expectedStock: s.stock,
        value: s.value,
        price: String(s.price),
        stock: String(s.stock),
        imagesText: ((s.images as string[]) ?? []).join('\n'),
        ops: {
          sellerSku: toText(s.sellerSku),
          barcode: toText(s.barcode),
          weightGram: toText(s.weightGram),
          lengthCm: toText(s.lengthCm),
          widthCm: toText(s.widthCm),
          heightCm: toText(s.heightCm),
          lowStockThreshold: toText(s.lowStockThreshold),
        },
        optionRefs: s.variantOptions.map((vo) => {
          const entry = vMap.get(vo.variantOption.variant.id);
          return {
            variantIndex: entry?.index ?? 0,
            optionIndex: entry?.optionIndex.get(vo.variantOption.id) ?? 0,
          };
        }),
      })),
    );
    setVariantsChanged(false);
  }, [productQuery.data]);

  const activeVariants = variants.filter(
    (v) => v.name.trim() && splitOptions(v.optionsText).length > 0,
  );

  const regenerate = (nextVariants: VariantForm[]) => {
    const signature = (list: VariantForm[], refs: SkuRow['optionRefs']) => {
      const active = list.filter((v) => v.name.trim() && splitOptions(v.optionsText).length > 0);
      return JSON.stringify(refs.map((ref) => [active[ref.variantIndex]?.name.trim(), splitOptions(active[ref.variantIndex]?.optionsText ?? '')[ref.optionIndex]]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
    };
    setVariants(nextVariants);
    setSkus((previous) => buildSkus(nextVariants, virtualPrice || basePrice).map((next) => {
      const matches = previous.filter((sku) => signature(appliedVariants, sku.optionRefs) === signature(nextVariants, next.optionRefs));
      return matches.length === 1 ? { ...matches[0], optionRefs: next.optionRefs } : next;
    }));
    setAppliedVariants(nextVariants);
    setVariantsChanged(false);
  };

  const updateVariant = (index: number, patch: Partial<VariantForm>) => {
    const next = variants.map((v, i) => (i === index ? { ...v, ...patch } : v));
    setVariants(next);
    setVariantsChanged(true);
  };

  const addVariant = () => {
    setVariants((prev) => [...prev, { name: '', optionsText: '' }]);
    setVariantsChanged(true);
  };

  const removeVariant = (index: number) => {
    setVariants(variants.filter((_, i) => i !== index));
    setVariantsChanged(true);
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
    mutationFn: (body: ManageProductControllerUpdateBody) =>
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
    if (variantsChanged) return toast.error('Bấm cập nhật danh sách phiên bản trước khi lưu.');
    if (skus.some((s) => !Number.isInteger(Number(s.stock)) || Number(s.stock) < 0 || !Number.isFinite(Number(s.price)) || Number(s.price) <= 0)) {
      return toast.error('Giá SKU phải lớn hơn 0; tồn kho phải là số nguyên không âm.');
    }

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
        ...opsPayload(s.ops),
      }),
    );

    const body: ManageProductControllerCreateBody = {
      basePrice: priceBase,
      virtualPrice: priceVirtual,
      brandId: brand,
      isPublic: isDraft ? false : isPublic,
      isDraft,
      publishAt: isDraft && publishAt ? new Date(publishAt).toISOString() : null,
      translations: [{ languageId: viLangId, name: name.trim(), description: description.trim() }],
      categoryIds,
      variants: variantsPayload,
      skus: skusPayload,
    };

    if (isEdit) {
      updateMutation.mutate({ ...body, skus: skusPayload.map((sku, index) => ({ ...sku, id: skus[index].id, expectedStock: skus[index].expectedStock })) });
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
              <div className="sm:col-span-2 rounded-lg border border-dashed border-line p-3">
                <label className="flex items-center gap-2 text-sm font-medium text-ink">
                  <input type="checkbox" checked={isDraft} onChange={(e) => setIsDraft(e.target.checked)} />
                  Lưu nháp (chưa đăng bán)
                </label>
                {isDraft && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
                    <span>Hẹn giờ đăng:</span>
                    <input
                      type="datetime-local"
                      className="input h-9 w-auto"
                      value={publishAt}
                      min={toLocalInput(new Date().toISOString())}
                      onChange={(e) => setPublishAt(e.target.value)}
                    />
                    <span className="text-xs">{publishAt ? 'Tự đăng lúc này (vẫn cần sàn duyệt).' : 'Để trống = giữ nháp đến khi bạn bỏ chọn.'}</span>
                  </div>
                )}
                {isEdit && (
                  <p className="mt-2 text-xs text-ink-soft">
                    Đổi tên, mô tả, ảnh hoặc danh mục thì sản phẩm chờ sàn duyệt lại (phiên bản {productQuery.data?.contentVersion ?? 1}). Đổi giá, tồn không cần duyệt.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* GĐ5.5: thuộc tính theo danh mục */}
          <section className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <h2 className="mb-3 text-sm font-bold text-ink">Thuộc tính sản phẩm</h2>
            {isEdit ? (
              <ProductAttributesEditor productId={productId} />
            ) : (
              <p className="text-sm text-ink-soft">Lưu sản phẩm trước, sau đó nhập thuộc tính theo danh mục (chất liệu, bảo hành…).</p>
            )}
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
              tổ hợp các lựa chọn khi bấm cập nhật. Phiên bản bị bỏ sẽ ngừng bán;
              các đơn cũ vẫn được giữ nguyên.
            </p>
            {variantsChanged && (
              <Button variant="ghost" onClick={() => regenerate(variants)}>
                Cập nhật danh sách phiên bản
              </Button>
            )}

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
                    <Fragment key={index}>
                    <tr>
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
                    <tr className="border-b border-line">
                      <td colSpan={4} className="pt-0">
                        {/* GĐ1.12: mã SKU, mã vạch, cân nặng/kích thước (báo giá ship), ngưỡng sắp hết */}
                        <div className="grid grid-cols-2 gap-2 pb-2 sm:grid-cols-4 lg:grid-cols-7">
                          {([
                            ['sellerSku', 'Mã SKU', 'text'],
                            ['barcode', 'Mã vạch', 'text'],
                            ['weightGram', 'Cân nặng (g)', 'number'],
                            ['lengthCm', 'Dài (cm)', 'number'],
                            ['widthCm', 'Rộng (cm)', 'number'],
                            ['heightCm', 'Cao (cm)', 'number'],
                            ['lowStockThreshold', 'Báo sắp hết khi ≤', 'number'],
                          ] as const).map(([key, label, type]) => (
                            <label key={key} className="block">
                              <span className="text-[11px] text-ink-soft">{label}</span>
                              <input
                                className="input tnum h-8 text-xs"
                                type={type}
                                min={type === 'number' ? (key === 'lowStockThreshold' ? 0 : 1) : undefined}
                                maxLength={type === 'text' ? 64 : undefined}
                                placeholder={key === 'lowStockThreshold' ? '5' : ''}
                                value={(sku.ops ?? EMPTY_OPS)[key]}
                                onChange={(e) =>
                                  updateSku(index, { ops: { ...(sku.ops ?? EMPTY_OPS), [key]: e.target.value } })
                                }
                              />
                            </label>
                          ))}
                        </div>
                      </td>
                    </tr>
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
            {touched && skus.some((s) => !Number.isInteger(Number(s.stock)) || Number(s.stock) < 0) && (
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

/** ISO → giá trị cho input datetime-local (giờ máy người dùng). */
function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
