import { useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  brandControllerCreate,
  brandControllerRemove,
  brandControllerUpdate,
  brandControllerUpsertTranslation,
  categoryControllerCreate,
  categoryControllerRemove,
  categoryControllerUpdate,
  categoryControllerUpsertTranslation,
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useLanguageControllerFindAll,
} from '../../../api/hooks';
import type {
  BrandControllerFindAll200Item,
  CategoryControllerFindAll200Item,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Field } from '../../../shared/ui/Field';
import { SelectField } from '../../../shared/ui/SelectField';
import { pickName } from '../../../shared/lib/format';
import { AdminCategoryAttributes } from './AdminCategoryAttributes';

type Brand = BrandControllerFindAll200Item;
type Category = CategoryControllerFindAll200Item;

type Tab = 'brands' | 'categories';

export function AdminCatalogPage() {
  const [tab, setTab] = useState<Tab>('brands');
  const [attributeCategory, setAttributeCategory] = useState<{ id: number; name: string } | null>(null);
  const [brandDialog, setBrandDialog] = useState<{
    mode: 'create' | 'edit';
    brand?: Brand;
  } | null>(null);
  const [categoryDialog, setCategoryDialog] = useState<{
    mode: 'create' | 'edit';
    category?: Category;
  } | null>(null);
  const [deleting, setDeleting] = useState<{ kind: Tab; id: number; name: string } | null>(null);

  const brandQuery = useBrandControllerFindAll({
    query: { select: (res) => res.data },
  });
  const categoryQuery = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });
  const languageQuery = useLanguageControllerFindAll({
    query: { select: (res) => res.data },
  });

  const viLangId = useMemo(
    () =>
      languageQuery.data?.find((l) => l.code === 'vi')?.id ??
      languageQuery.data?.[0]?.id ??
      2,
    [languageQuery.data],
  );

  const queryClient = useQueryClient();
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['/brands'] });
    queryClient.invalidateQueries({ queryKey: ['/categories'] });
  };

  const deleteBrand = useMutation({
    mutationFn: (id: number) => brandControllerRemove(id),
    onSuccess: () => {
      invalidate();
      setDeleting(null);
      toast.success('Đã xóa thương hiệu');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const deleteCategory = useMutation({
    mutationFn: (id: number) => categoryControllerRemove(id),
    onSuccess: () => {
      invalidate();
      setDeleting(null);
      toast.success('Đã xóa danh mục');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
        <h1 className="page-title">Danh mục &amp; Thương hiệu</h1>
        <span className="text-sm text-ink-soft">
          Quản lý catalog — thêm, sửa, xóa thương hiệu và danh mục
        </span>
      </div>

      {/* tabs */}
      <div className="mt-4 flex gap-2" role="tablist" aria-label="Catalog">
        {(
          [
            { key: 'brands', label: `Thương hiệu (${brandQuery.data?.length ?? 0})` },
            { key: 'categories', label: `Danh mục (${categoryQuery.data?.length ?? 0})` },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            role="tab"
            aria-selected={tab === t.key}
            className={clsx(
              'rounded-md px-4 py-2 text-sm font-semibold transition-colors',
              tab === t.key
                ? 'bg-accent text-white'
                : 'bg-white text-ink-soft shadow-[var(--shadow-card)] hover:text-accent',
            )}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
        <button
          className="ml-auto btn btn--primary"
          onClick={() =>
            tab === 'brands'
              ? setBrandDialog({ mode: 'create' })
              : setCategoryDialog({ mode: 'create' })
          }
        >
          <Plus size={15} aria-hidden />
          Thêm {tab === 'brands' ? 'thương hiệu' : 'danh mục'}
        </button>
      </div>

      {tab === 'brands' ? (
        <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
          {brandQuery.isPending ? (
            <p className="p-10 text-sm text-ink-soft">Đang tải…</p>
          ) : (
            <table className="tbl min-w-[36rem]">
              <thead>
                <tr>
                  <th>Logo</th>
                  <th>Tên</th>
                  <th>Mô tả</th>
                  <th aria-label="Thao tác" />
                </tr>
              </thead>
              <tbody>
                {brandQuery.data?.map((brand) => {
                  const name = pickName(brand.translations) ?? `Brand ${brand.id}`;
                  const desc = brand.translations.find(
                    (t) => t.languageId === viLangId,
                  )?.description;
                  return (
                    <tr key={brand.id}>
                      <td>
                        {brand.logo && !brand.logo.startsWith('data:') ? (
                          <img
                            src={brand.logo}
                            alt=""
                            className="h-10 w-10 rounded-md border border-line object-contain"
                            loading="lazy"
                          />
                        ) : (
                          <span className="grid h-10 w-10 place-items-center rounded-md bg-paper-emit text-xs font-bold text-ink-soft">
                            {name.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </td>
                      <td className="text-sm font-semibold text-ink">{name}</td>
                      <td className="max-w-64 truncate text-sm text-ink-soft">
                        {desc || '—'}
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            className="btn btn--ghost btn--sm"
                            onClick={() => setBrandDialog({ mode: 'edit', brand })}
                          >
                            <Pencil size={13} aria-hidden /> Sửa
                          </button>
                          <button
                            className="btn btn--ghost btn--sm text-error"
                            onClick={() => setDeleting({ kind: 'brands', id: brand.id, name })}
                          >
                            <Trash2 size={13} aria-hidden />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
          {categoryQuery.isPending ? (
            <p className="p-10 text-sm text-ink-soft">Đang tải…</p>
          ) : (
            <table className="tbl min-w-[36rem]">
              <thead>
                <tr>
                  <th>Tên</th>
                  <th>Danh mục cha</th>
                  <th>Mô tả</th>
                  <th aria-label="Thao tác" />
                </tr>
              </thead>
              <tbody>
                {categoryQuery.data?.map((category) => {
                  const name = pickName(category.translations) ?? `Danh mục ${category.id}`;
                  const parent = categoryQuery.data?.find(
                    (c) => c.id === category.parentCategoryId,
                  );
                  const parentName = parent
                    ? pickName(parent.translations) ?? `#${parent.id}`
                    : null;
                  const desc = category.translations.find(
                    (t) => t.languageId === viLangId,
                  )?.description;
                  return (
                    <tr key={category.id}>
                      <td className="text-sm font-semibold text-ink">{name}</td>
                      <td className="text-sm text-ink-soft">
                        {parentName ?? '—'}
                      </td>
                      <td className="max-w-64 truncate text-sm text-ink-soft">
                        {desc || '—'}
                      </td>
                      <td>
                        <div className="flex justify-end gap-1">
                          <button
                            className="btn btn--ghost btn--sm"
                            onClick={() =>
                              setCategoryDialog({ mode: 'edit', category })
                            }
                          >
                            <Pencil size={13} aria-hidden /> Sửa
                          </button>
                          <button
                            className="btn btn--ghost btn--sm text-error"
                            onClick={() => setDeleting({ kind: 'categories', id: category.id, name })}
                          >
                            <Trash2 size={13} aria-hidden />
                          </button>
                          <button className="btn btn--ghost btn--sm" onClick={() => setAttributeCategory({ id: category.id, name })}>Thuộc tính</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'categories' && attributeCategory && <AdminCategoryAttributes key={attributeCategory.id} categoryId={attributeCategory.id} name={attributeCategory.name} onClose={() => setAttributeCategory(null)} />}

      {brandDialog && (
        <BrandDialog
          mode={brandDialog.mode}
          brand={brandDialog.brand}
          viLangId={viLangId}
          onClose={() => setBrandDialog(null)}
          onDone={() => {
            setBrandDialog(null);
            invalidate();
          }}
        />
      )}

      {categoryDialog && (
        <CategoryDialog
          mode={categoryDialog.mode}
          category={categoryDialog.category}
          categories={categoryQuery.data}
          viLangId={viLangId}
          onClose={() => setCategoryDialog(null)}
          onDone={() => {
            setCategoryDialog(null);
            invalidate();
          }}
        />
      )}

      {deleting && (
        <Dialog open title="Xóa" onClose={() => setDeleting(null)}>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Xóa <span className="font-semibold text-ink">{deleting.name}</span>?
            Mục sẽ bị ẩn khỏi cửa hàng (soft delete).
          </p>
          <div className="mt-8 flex gap-3">
            <Button variant="ghost" wide onClick={() => setDeleting(null)}>
              Hủy
            </Button>
            <Button
              wide
              loading={
                (deleting.kind === 'brands' && deleteBrand.isPending) ||
                (deleting.kind === 'categories' && deleteCategory.isPending)
              }
              onClick={() =>
                deleting.kind === 'brands'
                  ? deleteBrand.mutate(deleting.id)
                  : deleteCategory.mutate(deleting.id)
              }
            >
              Xóa
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/* ─── Brand dialog ─────────────────────────────────────────── */

function BrandDialog({
  mode,
  brand,
  viLangId,
  onClose,
  onDone,
}: {
  mode: 'create' | 'edit';
  brand?: Brand;
  viLangId: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [logo, setLogo] = useState(brand?.logo ?? '');
  const [name, setName] = useState(brand ? pickName(brand.translations) ?? '' : '');
  const [description, setDescription] = useState(
    brand?.translations.find((t) => t.languageId === viLangId)?.description ?? '',
  );
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      let id = brand?.id;
      if (mode === 'create') {
        const created = await brandControllerCreate({ logo });
        id = created.data.id;
      } else {
        await brandControllerUpdate(brand!.id, { logo });
      }
      await brandControllerUpsertTranslation(id!, viLangId, {
        name,
        description,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/brands'] });
      toast.success(mode === 'create' ? 'Đã tạo thương hiệu' : 'Đã cập nhật');
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = () => {
    if (!name.trim()) {
      setError('Vui lòng nhập tên thương hiệu');
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <Dialog open title={mode === 'create' ? 'Thêm thương hiệu' : 'Sửa thương hiệu'} onClose={onClose}>
      <div className="mt-6 flex flex-col gap-4">
        <Field
          label="Tên (tiếng Việt) *"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={error ?? undefined}
        />
        <Field
          label="URL logo"
          placeholder="https://..."
          value={logo}
          onChange={(e) => setLogo(e.target.value)}
        />
        <div className="field">
          <label className="field-label" htmlFor="brand-desc">
            Mô tả
          </label>
          <input
            id="brand-desc"
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="mt-2 flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {mode === 'create' ? 'Tạo' : 'Lưu'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

/* ─── Category dialog ──────────────────────────────────────── */

function CategoryDialog({
  mode,
  category,
  categories,
  viLangId,
  onClose,
  onDone,
}: {
  mode: 'create' | 'edit';
  category?: Category;
  categories?: Category[];
  viLangId: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(category ? pickName(category.translations) ?? '' : '');
  const [description, setDescription] = useState(
    category?.translations.find((t) => t.languageId === viLangId)?.description ?? '',
  );
  const [parentId, setParentId] = useState(
    category?.parentCategoryId ? String(category.parentCategoryId) : '',
  );
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async () => {
      let id = category?.id;
      if (mode === 'create') {
        const created = await categoryControllerCreate({
          parentCategoryId: parentId ? Number(parentId) : undefined,
        });
        id = created.data.id;
      } else {
        await categoryControllerUpdate(category!.id, {
          parentCategoryId: parentId ? Number(parentId) : null,
        });
      }
      await categoryControllerUpsertTranslation(id!, viLangId, {
        name,
        description,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/categories'] });
      toast.success(mode === 'create' ? 'Đã tạo danh mục' : 'Đã cập nhật');
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = () => {
    if (!name.trim()) {
      setError('Vui lòng nhập tên danh mục');
      return;
    }
    setError(null);
    mutation.mutate();
  };

  return (
    <Dialog open title={mode === 'create' ? 'Thêm danh mục' : 'Sửa danh mục'} onClose={onClose}>
      <div className="mt-6 flex flex-col gap-4">
        <Field
          label="Tên (tiếng Việt) *"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={error ?? undefined}
        />
        <SelectField
          label="Danh mục cha"
          value={parentId}
          onChange={(e) => setParentId(e.target.value)}
        >
          <option value="">— Không có (danh mục gốc) —</option>
          {categories
            ?.filter((c) => c.id !== category?.id)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {pickName(c.translations) ?? `#${c.id}`}
              </option>
            ))}
        </SelectField>
        <div className="field">
          <label className="field-label" htmlFor="cat-desc">
            Mô tả
          </label>
          <input
            id="cat-desc"
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <div className="mt-2 flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Hủy
          </Button>
          <Button loading={mutation.isPending} onClick={submit}>
            {mode === 'create' ? 'Tạo' : 'Lưu'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
