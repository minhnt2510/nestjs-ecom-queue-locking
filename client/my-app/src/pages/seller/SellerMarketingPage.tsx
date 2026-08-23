import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import {
  promotionControllerCreate,
  promotionControllerRemove,
  promotionControllerUpdate,
  useManageProductControllerFindAll,
  usePromotionControllerFindAll,
  type PromotionControllerCreateBody,
  type PromotionControllerFindAll200Item,
  type PromotionControllerUpdateBody,
} from '../../api/hooks';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { pickName } from '../../lib/format';

type Promotion = PromotionControllerFindAll200Item;
type FormState = {
  id?: number;
  name: string;
  type: PromotionControllerCreateBody['type'];
  discountPercent: string;
  code: string;
  startAt: string;
  endAt: string;
  maxUses: string;
  productIds: number[];
};

const emptyForm: FormState = {
  name: '',
  type: 'VOUCHER',
  discountPercent: '',
  code: '',
  startAt: '',
  endAt: '',
  maxUses: '',
  productIds: [],
};

const TYPE_LABELS: Record<Promotion['type'], string> = {
  VOUCHER: 'Mã giảm giá',
  DISCOUNT: 'Giảm giá',
  FLASH_SALE: 'Flash Sale',
};

const TYPE_BADGE: Record<Promotion['type'], string> = {
  VOUCHER: 'bg-accent-soft text-accent',
  DISCOUNT: 'bg-gold/10 text-gold',
  FLASH_SALE: 'bg-error/10 text-error',
};

function promotionStatus(p: Promotion): { label: string; className: string } {
  if (!p.isActive) return { label: 'Đã tắt', className: 'bg-paper-emit text-ink-soft' };
  const now = Date.now();
  const start = p.startAt ? new Date(p.startAt).getTime() : null;
  const end = p.endAt ? new Date(p.endAt).getTime() : null;
  if (start && start > now) return { label: 'Sắp diễn ra', className: 'bg-gold/10 text-gold' };
  if (end && end < now) return { label: 'Đã kết thúc', className: 'bg-paper-emit text-ink-soft' };
  return { label: 'Đang chạy', className: 'bg-success/10 text-success' };
}

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SellerMarketingPage() {
  const queryClient = useQueryClient();
  const promotionsQuery = usePromotionControllerFindAll({
    query: { select: (res) => res.data },
  });
  const productsQuery = useManageProductControllerFindAll({
    query: { select: (res) => res.data },
  });

  const [form, setForm] = useState<FormState | null>(null);
  const [deleting, setDeleting] = useState<Promotion | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['/manage/promotions'] });

  const createMutation = useMutation({
    mutationFn: (body: PromotionControllerCreateBody) =>
      promotionControllerCreate(body),
    onSuccess: () => {
      invalidate();
      setForm(null);
      toast.success('Đã tạo khuyến mãi');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: PromotionControllerUpdateBody }) =>
      promotionControllerUpdate(id, body),
    onSuccess: () => {
      invalidate();
      setForm(null);
      toast.success('Đã cập nhật khuyến mãi');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => promotionControllerRemove(id),
    onSuccess: () => {
      invalidate();
      setDeleting(null);
      toast.success('Đã xóa khuyến mãi');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const openCreate = () => setForm(emptyForm);
  const openEdit = (p: Promotion) =>
    setForm({
      id: p.id,
      name: p.name,
      type: p.type,
      discountPercent: String(p.discountPercent),
      code: p.code ?? '',
      startAt: toDateTimeLocal(p.startAt),
      endAt: toDateTimeLocal(p.endAt),
      maxUses: p.maxUses != null ? String(p.maxUses) : '',
      productIds: (p.products ?? []).map((l) => l.productId),
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const body: PromotionControllerCreateBody = {
      name: form.name.trim(),
      type: form.type,
      discountPercent: Number(form.discountPercent),
      code: form.type === 'VOUCHER' && form.code.trim() ? form.code.trim() : undefined,
      startAt: form.startAt || undefined,
      endAt: form.endAt || undefined,
      maxUses:
        form.type === 'VOUCHER' && form.maxUses ? Number(form.maxUses) : undefined,
      productIds: form.type === 'VOUCHER' ? undefined : form.productIds,
    };
    if (form.id) {
      const updateBody: PromotionControllerUpdateBody = {
        name: body.name,
        discountPercent: body.discountPercent,
        code: body.code,
        startAt: body.startAt ?? null,
        endAt: body.endAt ?? null,
        maxUses: body.maxUses,
        productIds: body.productIds,
      };
      updateMutation.mutate({ id: form.id, body: updateBody });
    } else {
      createMutation.mutate(body);
    }
  };

  const isVoucher = form?.type === 'VOUCHER';
  const products = productsQuery.data ?? [];
  const promotions = promotionsQuery.data ?? [];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="page-title">Khuyến mãi</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Tạo mã giảm giá, giảm giá sản phẩm hoặc flash sale cho shop của bạn.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus size={16} aria-hidden />
          Tạo khuyến mãi
        </Button>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
        {promotionsQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải khuyến mãi…</p>
        ) : promotions.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">Chưa có khuyến mãi nào</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              Tạo mã giảm giá cho khách, giảm giá theo sản phẩm hoặc tổ chức flash
              sale để tăng doanh số.
            </p>
            <Button className="mt-1" onClick={openCreate}>
              <Plus size={16} aria-hidden />
              Tạo khuyến mãi
            </Button>
          </div>
        ) : (
          <table className="tbl min-w-[48rem]">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Loại</th>
                <th>Giảm</th>
                <th>Thời gian</th>
                <th>Đã dùng</th>
                <th>Trạng thái</th>
                <th aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody>
              {promotions.map((p) => {
                const status = promotionStatus(p);
                const period = p.startAt
                  ? `${toDateTimeLocal(p.startAt).replace('T', ' ')} → ${
                      p.endAt ? toDateTimeLocal(p.endAt).replace('T', ' ') : '∞'
                    }`
                  : 'Không giới hạn';
                return (
                  <tr key={p.id}>
                    <td>
                      <p className="text-sm font-semibold text-ink">{p.name}</p>
                      {p.code && (
                        <p className="tnum mt-0.5 text-xs font-bold tracking-wide text-accent">
                          {p.code}
                        </p>
                      )}
                    </td>
                    <td>
                      <span
                        className={`inline-block rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TYPE_BADGE[p.type]}`}
                      >
                        {TYPE_LABELS[p.type]}
                      </span>
                    </td>
                    <td className="tnum text-sm font-bold text-error">
                      -{p.discountPercent}%
                    </td>
                    <td className="tnum text-xs text-ink-soft">{period}</td>
                    <td className="tnum text-sm text-ink">
                      {p.maxUses != null
                        ? `${p.usedCount}/${p.maxUses}`
                        : p.usedCount}
                    </td>
                    <td>
                      <span
                        className={`inline-block rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil size={13} aria-hidden />
                          Sửa
                        </button>
                        <button
                          className="btn btn--ghost btn--sm text-error"
                          onClick={() => setDeleting(p)}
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

      {/* form dialog */}
      {form && (
        <Dialog
          open
          title={form.id ? 'Sửa khuyến mãi' : 'Tạo khuyến mãi'}
          onClose={() => setForm(null)}
        >
          <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
            <label className="field-label" htmlFor="promo-name">
              Tên khuyến mãi
            </label>
            <input
              id="promo-name"
              className="input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
              maxLength={100}
            />

            <label className="field-label" htmlFor="promo-type">
              Loại
            </label>
            <select
              id="promo-type"
              className="input"
              value={form.type}
              onChange={(e) =>
                setForm({
                  ...form,
                  type: e.target.value as FormState['type'],
                })
              }
            >
              <option value="VOUCHER">Mã giảm giá (khách nhập mã khi đặt hàng)</option>
              <option value="DISCOUNT">Giảm giá theo sản phẩm</option>
              <option value="FLASH_SALE">Flash Sale (theo khung giờ)</option>
            </select>

            <label className="field-label" htmlFor="promo-percent">
              Phần trăm giảm (1–90%)
            </label>
            <input
              id="promo-percent"
              className="input"
              type="number"
              min={1}
              max={90}
              value={form.discountPercent}
              onChange={(e) =>
                setForm({ ...form, discountPercent: e.target.value })
              }
              required
            />

            {isVoucher && (
              <>
                <label className="field-label" htmlFor="promo-code">
                  Mã giảm giá (4–20 ký tự, in hoa)
                </label>
                <input
                  id="promo-code"
                  className="input tnum"
                  value={form.code}
                  onChange={(e) =>
                    setForm({ ...form, code: e.target.value.toUpperCase() })
                  }
                  required
                  pattern="[A-Z0-9]{4,20}"
                  placeholder="VD: SALE20"
                />

                <label className="field-label" htmlFor="promo-maxuses">
                  Giới hạn lượt dùng (để trống = không giới hạn)
                </label>
                <input
                  id="promo-maxuses"
                  className="input tnum"
                  type="number"
                  min={1}
                  value={form.maxUses}
                  onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
                />
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label" htmlFor="promo-start">
                  Bắt đầu {form.type === 'FLASH_SALE' && '(bắt buộc)'}
                </label>
                <input
                  id="promo-start"
                  className="input tnum"
                  type="datetime-local"
                  value={form.startAt}
                  onChange={(e) => setForm({ ...form, startAt: e.target.value })}
                  required={form.type === 'FLASH_SALE'}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="promo-end">
                  Kết thúc {form.type === 'FLASH_SALE' && '(bắt buộc)'}
                </label>
                <input
                  id="promo-end"
                  className="input tnum"
                  type="datetime-local"
                  value={form.endAt}
                  onChange={(e) => setForm({ ...form, endAt: e.target.value })}
                  required={form.type === 'FLASH_SALE'}
                />
              </div>
            </div>

            {!isVoucher && (
              <div>
                <p className="field-label">Áp dụng cho sản phẩm</p>
                <div className="max-h-52 overflow-y-auto rounded-sm border border-line">
                  {productsQuery.isPending ? (
                    <p className="p-4 text-sm text-ink-soft">Đang tải sản phẩm…</p>
                  ) : products.length === 0 ? (
                    <p className="p-4 text-sm text-ink-soft">
                      Chưa có sản phẩm nào.
                    </p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {products.map((p) => {
                        const checked = form.productIds.includes(p.id);
                        return (
                          <li key={p.id}>
                            <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2.5 text-sm hover:bg-paper-emit">
                              <input
                                type="checkbox"
                                className="accent-[var(--accent)]"
                                checked={checked}
                                onChange={() =>
                                  setForm({
                                    ...form,
                                    productIds: checked
                                      ? form.productIds.filter((id) => id !== p.id)
                                      : [...form.productIds, p.id],
                                  })
                                }
                              />
                              <span className="truncate">
                                {pickName(p.translations) ?? p.sku}
                              </span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                {!isVoucher && form.productIds.length === 0 && (
                  <p className="mt-1 text-xs text-error">
                    Cần chọn ít nhất một sản phẩm
                  </p>
                )}
              </div>
            )}

            <div className="mt-2 flex gap-3">
              <Button variant="ghost" wide onClick={() => setForm(null)}>
                Hủy
              </Button>
              <Button
                wide
                loading={createMutation.isPending || updateMutation.isPending}
                disabled={!isVoucher && form.productIds.length === 0}
                type="submit"
              >
                {form.id ? 'Lưu thay đổi' : 'Tạo khuyến mãi'}
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {deleting && (
        <Dialog open title="Xóa khuyến mãi" onClose={() => setDeleting(null)}>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Bạn chắc chắn muốn xóa{' '}
            <span className="font-semibold text-ink">{deleting.name}</span>?
            Khuyến mãi sẽ ngừng áp dụng.
          </p>
          <div className="mt-8 flex gap-3">
            <Button variant="ghost" wide onClick={() => setDeleting(null)}>
              Không, giữ lại
            </Button>
            <Button
              wide
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(deleting.id)}
            >
              Xóa
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
