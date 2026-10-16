import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { useAuth, errorMessage } from '../../auth/AuthContext';
import {
  sellerCollectionControllerCreate,
  sellerCollectionControllerList,
  sellerCollectionControllerRemove,
  sellerCollectionControllerUpdate,
  useProductControllerFindAll,
} from '../../api/hooks';
import type { SellerCollectionControllerList200Item } from '../../api/hooks';
import { Button } from '../ui/Button';
import { pickName } from '../../lib/format';

const KEY = ['/seller/collections'] as const;

/** GĐ7.7: shop tự tạo bộ sưu tập hiển thị trên trang shop. */
export function ShopCollectionsEditor() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: KEY, queryFn: () => sellerCollectionControllerList().then((r) => r.data) });
  const products = useProductControllerFindAll({ sellerId: user?.id, limit: 48 }, { query: { enabled: !!user?.id, select: (res) => res.data.data } });
  const [editing, setEditing] = useState<SellerCollectionControllerList200Item | 'new' | null>(null);
  const [name, setName] = useState('');
  const [ids, setIds] = useState<number[]>([]);

  const open = (c: SellerCollectionControllerList200Item | 'new') => {
    setEditing(c);
    setName(c === 'new' ? '' : c.name);
    setIds(c === 'new' ? [] : c.productIds);
  };
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: KEY });
    setEditing(null);
  };
  const save = useMutation({
    mutationFn: () =>
      editing === 'new'
        ? sellerCollectionControllerCreate({ name, productIds: ids, sortOrder: list.data?.length ?? 0 })
        : sellerCollectionControllerUpdate((editing as SellerCollectionControllerList200Item).id, { name, productIds: ids }),
    onSuccess: () => {
      toast.success('Đã lưu bộ sưu tập');
      done();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const toggle = useMutation({
    mutationFn: (c: SellerCollectionControllerList200Item) => sellerCollectionControllerUpdate(c.id, { isActive: !c.isActive }),
    onSuccess: done,
    onError: (err) => toast.error(errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (id: number) => sellerCollectionControllerRemove(id),
    onSuccess: done,
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="font-semibold text-ink">Bộ sưu tập trên trang shop</h2>
          <p className="text-xs text-ink-soft">Nhóm sản phẩm theo chủ đề, hiện trên trang shop theo thứ tự tạo. Tối đa 10 bộ, mỗi bộ 30 sản phẩm.</p>
        </div>
        <Button type="button" className="btn--sm flex items-center gap-1" onClick={() => open('new')}>
          <Plus size={14} /> Thêm
        </Button>
      </div>
      <ul className="divide-y divide-paper-emit text-sm">
        {list.data?.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2">
            <button type="button" className="text-left" onClick={() => open(c)}>
              <span className="font-medium text-ink">{c.name}</span>
              <span className="ml-2 text-xs text-ink-soft">{c.productIds.length} sản phẩm</span>
            </button>
            <span className="flex items-center gap-3">
              <label className="flex items-center gap-1 text-xs text-ink-soft">
                <input type="checkbox" checked={c.isActive} onChange={() => toggle.mutate(c)} /> Hiển thị
              </label>
              <button type="button" className="text-error" aria-label="Xóa" onClick={() => remove.mutate(c.id)}>
                <Trash2 size={14} />
              </button>
            </span>
          </li>
        ))}
        {list.data && !list.data.length && <li className="py-3 text-ink-soft">Chưa có bộ sưu tập nào.</li>}
      </ul>
      {editing && (
        <div className="mt-4 space-y-3 rounded-lg border border-paper-emit p-4">
          <input className="input w-full" placeholder="Tên bộ sưu tập (vd: Hàng mới về)" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="max-h-48 overflow-y-auto rounded border border-paper-emit p-2 text-xs">
            {products.isLoading && <p>Đang tải sản phẩm…</p>}
            {products.isError && <p role="alert">Không tải được sản phẩm: {errorMessage(products.error)}</p>}
            {(products.data ?? []).map((p) => {
              const checked = ids.includes(p.id);
              return (
                <label key={p.id} className="flex items-center gap-2 rounded px-1 py-1 hover:bg-paper-emit">
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && ids.length >= 30}
                    onChange={() => setIds((x) => (checked ? x.filter((i) => i !== p.id) : [...x, p.id]))}
                  />
                  <span className="truncate text-ink">{pickName(p.translations) || p.sku}</span>
                </label>
              );
            })}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className="btn--sm" onClick={() => setEditing(null)}>
              Hủy
            </Button>
            <Button type="button" className="btn--sm" disabled={name.trim().length < 2 || !ids.length} loading={save.isPending} onClick={() => save.mutate()}>
              Lưu
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
