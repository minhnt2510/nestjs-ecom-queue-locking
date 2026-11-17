import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Pencil, Plus, Trash2, X, Zap } from 'lucide-react';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  promotionControllerCreate,
  promotionControllerRemove,
  promotionControllerUpdate,
  useManageProductControllerFindAll,
  usePromotionControllerFindAll,
  type PromotionControllerCreateBody,
  type PromotionControllerFindAll200Item,
  type PromotionControllerUpdateBody,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { formatVND, pickName } from '../../../shared/lib/format';

type Promotion = PromotionControllerFindAll200Item;
type PromoType = PromotionControllerCreateBody['type'];
type DiscountKind = NonNullable<PromotionControllerCreateBody['discountType']>;
type Audience = NonNullable<PromotionControllerCreateBody['audience']>;
type ComboKind = NonNullable<PromotionControllerCreateBody['comboType']>;

type FlashRow = { skuId: number; salePrice: string; quota: string; perUserLimit: string; sold: number };

type FormState = {
  id?: number;
  name: string;
  type: PromoType;
  discountPercent: string;
  code: string;
  startAt: string;
  endAt: string;
  maxUses: string;
  productIds: number[];
  discountType: DiscountKind;
  discountAmount: string;
  maxDiscount: string;
  minOrderValue: string;
  perUserLimit: string;
  audience: Audience;
  voucherScope: 'SHOP' | 'PRODUCTS';
  comboType: ComboKind;
  comboBuyQty: string;
  comboGetQty: string;
  comboPercent: string;
  comboPrice: string;
  flashItems: FlashRow[];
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
  discountType: 'PERCENT',
  discountAmount: '',
  maxDiscount: '',
  minOrderValue: '',
  perUserLimit: '',
  audience: 'ALL',
  voucherScope: 'SHOP',
  comboType: 'MULTI_BUY',
  comboBuyQty: '2',
  comboGetQty: '1',
  comboPercent: '',
  comboPrice: '',
  flashItems: [],
};

const TYPE_LABELS: Record<Promotion['type'], string> = {
  VOUCHER: 'Voucher',
  DISCOUNT: 'Giảm giá',
  FLASH_SALE: 'Flash Sale',
  COMBO: 'Combo',
};

const TYPE_BADGE: Record<Promotion['type'], string> = {
  VOUCHER: 'bg-accent-soft text-accent',
  DISCOUNT: 'bg-gold/10 text-gold',
  FLASH_SALE: 'bg-error/10 text-error',
  COMBO: 'bg-success/10 text-success',
};

const AUDIENCE_LABELS: Record<Audience, string> = {
  ALL: 'Mọi người',
  FOLLOWERS: 'Người theo dõi shop',
  NEW_BUYERS: 'Khách mua lần đầu',
  RETURNING: 'Khách đã từng mua',
};

const COMBO_LABELS: Record<ComboKind, string> = {
  BUY_X_GET_Y: 'Mua X tặng Y',
  MULTI_BUY: 'Mua nhiều giảm thêm %',
  BUNDLE_PRICE: 'Gói giá cố định',
};

const num = (v: string) => (v.trim() === '' ? undefined : Number(v));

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

/** Mô tả ngắn mức giảm cho bảng danh sách. */
function benefitText(p: Promotion): string {
  switch (p.type) {
    case 'VOUCHER':
      if (p.discountType === 'AMOUNT') return `-${formatVND(p.discountAmount ?? 0)}`;
      if (p.discountType === 'FREESHIP') return p.maxDiscount ? `Freeship tối đa ${formatVND(p.maxDiscount)}` : 'Freeship';
      return `-${p.discountPercent}%${p.maxDiscount ? ` (tối đa ${formatVND(p.maxDiscount)})` : ''}`;
    case 'DISCOUNT':
      return `-${p.discountPercent}%`;
    case 'FLASH_SALE':
      return p.flashItems?.length ? `${p.flashItems.length} SKU giá sale` : `-${p.discountPercent}%`;
    case 'COMBO':
      if (p.comboType === 'BUY_X_GET_Y') return `Mua ${p.comboBuyQty} tặng ${p.comboGetQty}`;
      if (p.comboType === 'MULTI_BUY') return `Từ ${p.comboBuyQty} món -${p.comboPercent}%`;
      if (p.comboType === 'BUNDLE_PRICE') return `${p.comboBuyQty} món ${formatVND(p.comboPrice ?? 0)}`;
      return 'Combo';
  }
}

function conditionText(p: Promotion): string {
  const parts: string[] = [];
  if (p.type === 'VOUCHER') {
    if (p.minOrderValue > 0) parts.push(`Đơn từ ${formatVND(p.minOrderValue)}`);
    if (p.perUserLimit) parts.push(`${p.perUserLimit} lượt/người`);
    if (p.audience !== 'ALL') parts.push(AUDIENCE_LABELS[p.audience]);
    if (p.products?.length) parts.push(`${p.products.length} sản phẩm`);
  } else if (p.type === 'FLASH_SALE' && p.flashItems?.length) {
    const sold = p.flashItems.reduce((a, f) => a + f.sold, 0);
    const quota = p.flashItems.reduce((a, f) => a + f.quota, 0);
    parts.push(`Đã bán ${sold}/${quota} suất`);
  } else if (p.products?.length) {
    parts.push(`${p.products.length} sản phẩm`);
  }
  return parts.join(' · ') || '—';
}

/** Hộp thoại rộng cho form khuyến mãi (bảng SKU flash sale cần chỗ). */
function WideDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[400] grid place-items-center p-4">
      <button type="button" aria-label="Đóng" className="absolute inset-0 cursor-default bg-ink/40" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-line-strong bg-paper p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4">
          <p className="label-caps text-ink">{title}</p>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Đóng">
            <X size={16} aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SellerMarketingPage() {
  const queryClient = useQueryClient();
  const promotionsQuery = usePromotionControllerFindAll({ query: { select: (res) => res.data } });
  const productsQuery = useManageProductControllerFindAll({ query: { select: (res) => res.data } });

  const [tab, setTab] = useState<PromoType | 'ALL'>('ALL');
  const [form, setForm] = useState<FormState | null>(null);
  const [deleting, setDeleting] = useState<Promotion | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['/manage/promotions'] });

  const createMutation = useMutation({
    mutationFn: (body: PromotionControllerCreateBody) => promotionControllerCreate(body),
    onSuccess: () => {
      invalidate();
      setForm(null);
      toast.success('Đã tạo khuyến mãi');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: number; body: PromotionControllerUpdateBody }) => promotionControllerUpdate(id, body),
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

  const products = useMemo(() => productsQuery.data ?? [], [productsQuery.data]);
  const skuIndex = useMemo(() => {
    const map = new Map<number, { productName: string; value: string; price: number; stock: number; productId: number }>();
    for (const p of products) {
      const name = pickName(p.translations) ?? p.sku;
      for (const s of p.skus ?? []) map.set(s.id, { productName: name, value: s.value, price: s.price, stock: s.stock, productId: p.id });
    }
    return map;
  }, [products]);
  const promotions = promotionsQuery.data ?? [];
  const counts = promotions.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.type]: (acc[p.type] ?? 0) + 1 }), {});
  const visible = tab === 'ALL' ? promotions : promotions.filter((p) => p.type === tab);

  const openCreate = (type: PromoType = 'VOUCHER') => setForm({ ...emptyForm, type });
  const openEdit = (p: Promotion) =>
    setForm({
      ...emptyForm,
      id: p.id,
      name: p.name,
      type: p.type,
      discountPercent: p.discountPercent ? String(p.discountPercent) : '',
      code: p.code ?? '',
      startAt: toDateTimeLocal(p.startAt),
      endAt: toDateTimeLocal(p.endAt),
      maxUses: p.maxUses != null ? String(p.maxUses) : '',
      productIds: (p.products ?? []).map((l) => l.productId),
      discountType: p.discountType,
      discountAmount: p.discountAmount != null ? String(p.discountAmount) : '',
      maxDiscount: p.maxDiscount != null ? String(p.maxDiscount) : '',
      minOrderValue: p.minOrderValue ? String(p.minOrderValue) : '',
      perUserLimit: p.perUserLimit != null ? String(p.perUserLimit) : '',
      audience: p.audience,
      voucherScope: p.type === 'VOUCHER' && p.products?.length ? 'PRODUCTS' : 'SHOP',
      comboType: p.comboType ?? 'MULTI_BUY',
      comboBuyQty: p.comboBuyQty != null ? String(p.comboBuyQty) : '2',
      comboGetQty: p.comboGetQty != null ? String(p.comboGetQty) : '1',
      comboPercent: p.comboPercent != null ? String(p.comboPercent) : '',
      comboPrice: p.comboPrice != null ? String(p.comboPrice) : '',
      flashItems: (p.flashItems ?? []).map((f) => ({
        skuId: f.skuId,
        salePrice: String(f.salePrice),
        quota: String(f.quota),
        perUserLimit: String(f.perUserLimit),
        sold: f.sold,
      })),
    });

  const buildBody = (f: FormState): PromotionControllerCreateBody => {
    const base: PromotionControllerCreateBody = {
      name: f.name.trim(),
      type: f.type,
      // Ô datetime-local là giờ máy người dùng; gửi kèm múi giờ để máy chủ không hiểu nhầm là UTC.
      startAt: f.startAt ? new Date(f.startAt).toISOString() : undefined,
      endAt: f.endAt ? new Date(f.endAt).toISOString() : undefined,
    };
    switch (f.type) {
      case 'VOUCHER':
        return {
          ...base,
          code: f.code.trim(),
          discountType: f.discountType,
          discountPercent: f.discountType === 'PERCENT' ? num(f.discountPercent) : undefined,
          discountAmount: f.discountType === 'AMOUNT' ? (num(f.discountAmount) ?? null) : null,
          maxDiscount: f.discountType === 'AMOUNT' ? null : (num(f.maxDiscount) ?? null),
          minOrderValue: num(f.minOrderValue) ?? 0,
          maxUses: num(f.maxUses) ?? null,
          perUserLimit: num(f.perUserLimit) ?? null,
          audience: f.audience,
          productIds: f.voucherScope === 'PRODUCTS' ? f.productIds : [],
        };
      case 'DISCOUNT':
        return { ...base, discountPercent: num(f.discountPercent), productIds: f.productIds };
      case 'FLASH_SALE':
        return {
          ...base,
          flashItems: f.flashItems.map((r) => ({
            skuId: r.skuId,
            salePrice: Number(r.salePrice),
            quota: Number(r.quota),
            perUserLimit: num(r.perUserLimit) ?? 3,
          })),
        };
      case 'COMBO':
        return {
          ...base,
          productIds: f.productIds,
          comboType: f.comboType,
          comboBuyQty: num(f.comboBuyQty) ?? null,
          comboGetQty: f.comboType === 'BUY_X_GET_Y' ? (num(f.comboGetQty) ?? null) : null,
          comboPercent: f.comboType === 'MULTI_BUY' ? (num(f.comboPercent) ?? null) : null,
          comboPrice: f.comboType === 'BUNDLE_PRICE' ? (num(f.comboPrice) ?? null) : null,
        };
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const body = buildBody(form);
    if (form.id) {
      const { type: _type, ...rest } = body;
      updateMutation.mutate({ id: form.id, body: { ...rest, startAt: body.startAt ?? null, endAt: body.endAt ?? null } });
    } else {
      createMutation.mutate(body);
    }
  };

  /** Lỗi chặn nút lưu (server vẫn kiểm lại đầy đủ). */
  const formProblem = (f: FormState): string | null => {
    if (!f.name.trim()) return 'Nhập tên khuyến mãi';
    if (f.startAt && f.endAt && f.startAt >= f.endAt) return 'Thời gian kết thúc phải sau thời gian bắt đầu';
    switch (f.type) {
      case 'VOUCHER':
        if (!/^[A-Z0-9]{4,20}$/.test(f.code)) return 'Mã gồm 4–20 chữ in hoa hoặc số';
        if (f.discountType === 'PERCENT' && !((num(f.discountPercent) ?? 0) >= 1 && (num(f.discountPercent) ?? 0) <= 90)) return 'Phần trăm giảm từ 1 đến 90';
        if (f.discountType === 'AMOUNT' && !((num(f.discountAmount) ?? 0) > 0)) return 'Nhập số tiền giảm';
        if (f.voucherScope === 'PRODUCTS' && f.productIds.length === 0) return 'Chọn ít nhất một sản phẩm';
        return null;
      case 'DISCOUNT':
        if (!((num(f.discountPercent) ?? 0) >= 1 && (num(f.discountPercent) ?? 0) <= 90)) return 'Phần trăm giảm từ 1 đến 90';
        if (f.productIds.length === 0) return 'Chọn ít nhất một sản phẩm';
        return null;
      case 'FLASH_SALE': {
        if (!f.startAt || !f.endAt) return 'Flash sale cần thời gian bắt đầu và kết thúc';
        if (f.flashItems.length === 0) return 'Chọn ít nhất một SKU';
        for (const r of f.flashItems) {
          const sku = skuIndex.get(r.skuId);
          const price = Number(r.salePrice);
          const quota = Number(r.quota);
          if (!(price > 0) || (sku && price >= sku.price)) return `Giá sale của "${sku?.value ?? r.skuId}" phải thấp hơn giá gốc`;
          if (!(quota >= 1) || quota < r.sold) return `Số suất của "${sku?.value ?? r.skuId}" không hợp lệ`;
          if (sku && quota - r.sold > sku.stock) return `Số suất của "${sku.value}" vượt tồn kho (${sku.stock})`;
        }
        return null;
      }
      case 'COMBO':
        if (f.productIds.length === 0) return 'Chọn sản phẩm áp dụng combo';
        if (f.comboType === 'BUY_X_GET_Y' && !((num(f.comboBuyQty) ?? 0) >= 1 && (num(f.comboGetQty) ?? 0) >= 1)) return 'Nhập X và Y';
        if (f.comboType === 'MULTI_BUY' && !((num(f.comboBuyQty) ?? 0) >= 2 && (num(f.comboPercent) ?? 0) >= 1)) return 'Cần số món tối thiểu (≥ 2) và % giảm';
        if (f.comboType === 'BUNDLE_PRICE' && !((num(f.comboBuyQty) ?? 0) >= 2 && (num(f.comboPrice) ?? 0) > 0)) return 'Cần số món mỗi gói (≥ 2) và giá gói';
        return null;
    }
  };

  const problem = form ? formProblem(form) : null;

  const productPicker = (f: FormState) => (
    <div>
      <p className="field-label">Áp dụng cho sản phẩm</p>
      <div className="max-h-48 overflow-y-auto rounded-sm border border-line">
        {productsQuery.isPending ? (
          <p className="p-4 text-sm text-ink-soft">Đang tải sản phẩm…</p>
        ) : products.length === 0 ? (
          <p className="p-4 text-sm text-ink-soft">Chưa có sản phẩm nào.</p>
        ) : (
          <ul className="divide-y divide-line">
            {products.map((p) => {
              const checked = f.productIds.includes(p.id);
              return (
                <li key={p.id}>
                  <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm hover:bg-paper-emit">
                    <input
                      type="checkbox"
                      className="accent-[var(--accent)]"
                      checked={checked}
                      onChange={() =>
                        setForm({
                          ...f,
                          productIds: checked ? f.productIds.filter((id) => id !== p.id) : [...f.productIds, p.id],
                        })
                      }
                    />
                    <span className="truncate">{pickName(p.translations) ?? p.sku}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  const flashEditor = (f: FormState) => {
    const chosen = new Set(f.flashItems.map((r) => r.skuId));
    const setRow = (skuId: number, patch: Partial<FlashRow>) =>
      setForm({ ...f, flashItems: f.flashItems.map((r) => (r.skuId === skuId ? { ...r, ...patch } : r)) });
    return (
      <div>
        <p className="field-label">SKU tham gia flash sale</p>
        <p className="mb-1.5 text-xs text-ink-soft">
          Mỗi SKU có giá sale và số suất riêng. Mặc định mỗi người mua tối đa 3 suất. Hết suất thì sản phẩm về giá thường.
        </p>
        <div className="max-h-72 overflow-y-auto rounded-sm border border-line">
          {products.length === 0 ? (
            <p className="p-4 text-sm text-ink-soft">Chưa có sản phẩm nào.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-paper-emit text-[11px] uppercase tracking-wide text-ink-soft">
                <tr>
                  <th className="px-2 py-2">SKU</th>
                  <th className="px-2 py-2 text-right">Giá gốc / tồn</th>
                  <th className="px-2 py-2">Giá sale</th>
                  <th className="px-2 py-2">Số suất</th>
                  <th className="px-2 py-2">Mỗi người</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {products.flatMap((p) =>
                  (p.skus ?? []).map((s) => {
                    const row = f.flashItems.find((r) => r.skuId === s.id);
                    const on = chosen.has(s.id);
                    return (
                      <tr key={s.id} className={clsx(on && 'bg-error/5')}>
                        <td className="px-2 py-1.5">
                          <label className="flex cursor-pointer items-center gap-2">
                            <input
                              type="checkbox"
                              aria-label={`Chọn ${s.value}`}
                              className="accent-[var(--accent)]"
                              checked={on}
                              disabled={!!row && row.sold > 0}
                              onChange={() =>
                                setForm({
                                  ...f,
                                  flashItems: on
                                    ? f.flashItems.filter((r) => r.skuId !== s.id)
                                    : [...f.flashItems, { skuId: s.id, salePrice: '', quota: '', perUserLimit: '3', sold: 0 }],
                                })
                              }
                            />
                            <span className="min-w-0">
                              <span className="block max-w-[180px] truncate font-semibold text-ink">{pickName(p.translations) ?? p.sku}</span>
                              <span className="text-ink-soft">{s.value}</span>
                              {row && row.sold > 0 && <span className="ml-1 text-error">· đã bán {row.sold}</span>}
                            </span>
                          </label>
                        </td>
                        <td className="tnum px-2 py-1.5 text-right text-ink-soft">
                          {formatVND(s.price)}
                          <br />
                          tồn {s.stock}
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            aria-label={`Giá sale ${s.value}`}
                            className="input tnum h-8 w-28 px-2 text-xs"
                            type="number"
                            min={1}
                            disabled={!on}
                            value={row?.salePrice ?? ''}
                            onChange={(e) => setRow(s.id, { salePrice: e.target.value })}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            aria-label={`Số suất ${s.value}`}
                            className="input tnum h-8 w-20 px-2 text-xs"
                            type="number"
                            min={Math.max(1, row?.sold ?? 0)}
                            disabled={!on}
                            value={row?.quota ?? ''}
                            onChange={(e) => setRow(s.id, { quota: e.target.value })}
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            aria-label={`Giới hạn mỗi người ${s.value}`}
                            className="input tnum h-8 w-16 px-2 text-xs"
                            type="number"
                            min={1}
                            disabled={!on}
                            value={row?.perUserLimit ?? ''}
                            onChange={(e) => setRow(s.id, { perUserLimit: e.target.value })}
                          />
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="page-title">Khuyến mãi</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Voucher, giảm giá sản phẩm, flash sale có giới hạn suất và combo. Thứ tự áp dụng: giảm giá/flash sale → combo → voucher → freeship.
          </p>
        </div>
        <Button onClick={() => openCreate(tab === 'ALL' ? 'VOUCHER' : tab)}>
          <Plus size={16} aria-hidden />
          Tạo khuyến mãi
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap gap-1">
        {(['ALL', 'VOUCHER', 'DISCOUNT', 'FLASH_SALE', 'COMBO'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={clsx('btn btn--sm', tab === t ? 'btn--primary' : 'btn--ghost')}
          >
            <span className="btn-label">
              {t === 'ALL' ? `Tất cả (${promotions.length})` : `${TYPE_LABELS[t]} (${counts[t] ?? 0})`}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
        {promotionsQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải khuyến mãi…</p>
        ) : promotionsQuery.isError ? (
          <p className="p-10 text-sm text-error">{errorMessage(promotionsQuery.error)}</p>
        ) : visible.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-6 py-16 text-center">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">Chưa có khuyến mãi nào</p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              Tạo voucher có điều kiện, giảm giá theo sản phẩm, flash sale giới hạn suất hoặc combo để tăng doanh số.
            </p>
            <Button className="mt-1" onClick={() => openCreate(tab === 'ALL' ? 'VOUCHER' : tab)}>
              <Plus size={16} aria-hidden />
              Tạo khuyến mãi
            </Button>
          </div>
        ) : (
          <table className="tbl min-w-[56rem]">
            <thead>
              <tr>
                <th>Tên</th>
                <th>Loại</th>
                <th>Mức giảm</th>
                <th>Điều kiện</th>
                <th>Thời gian</th>
                <th>Đã dùng</th>
                <th>Trạng thái</th>
                <th aria-label="Thao tác" />
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => {
                const status = promotionStatus(p);
                const period = p.startAt
                  ? `${toDateTimeLocal(p.startAt).replace('T', ' ')} → ${p.endAt ? toDateTimeLocal(p.endAt).replace('T', ' ') : '∞'}`
                  : 'Không giới hạn';
                return (
                  <tr key={p.id}>
                    <td>
                      <p className="text-sm font-semibold text-ink">{p.name}</p>
                      {p.code && <p className="tnum mt-0.5 text-xs font-bold tracking-wide text-accent">{p.code}</p>}
                    </td>
                    <td>
                      <span className={`inline-block rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${TYPE_BADGE[p.type]}`}>
                        {TYPE_LABELS[p.type]}
                      </span>
                    </td>
                    <td className="tnum text-sm font-bold text-error">{benefitText(p)}</td>
                    <td className="text-xs text-ink-soft">{conditionText(p)}</td>
                    <td className="tnum text-xs text-ink-soft">{period}</td>
                    <td className="tnum text-sm text-ink">
                      {p.type === 'VOUCHER' ? (p.maxUses != null ? `${p.usedCount}/${p.maxUses}` : p.usedCount) : '—'}
                    </td>
                    <td>
                      <span className={`inline-block rounded-sm px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${status.className}`}>
                        {status.label}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button className="btn btn--ghost btn--sm" onClick={() => openEdit(p)}>
                          <Pencil size={13} aria-hidden />
                          Sửa
                        </button>
                        <button className="btn btn--ghost btn--sm text-error" aria-label={`Xóa ${p.name}`} onClick={() => setDeleting(p)}>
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

      {form && (
        <WideDialog title={form.id ? 'Sửa khuyến mãi' : 'Tạo khuyến mãi'} onClose={() => setForm(null)}>
          <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="promo-name">Tên khuyến mãi</label>
                <input
                  id="promo-name"
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                  maxLength={100}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="promo-type">Loại</label>
                <select
                  id="promo-type"
                  className="input"
                  value={form.type}
                  disabled={!!form.id}
                  onChange={(e) => setForm({ ...emptyForm, name: form.name, type: e.target.value as PromoType })}
                >
                  <option value="VOUCHER">Voucher (khách nhập mã)</option>
                  <option value="DISCOUNT">Giảm giá theo sản phẩm</option>
                  <option value="FLASH_SALE">Flash Sale (giá theo SKU, có suất)</option>
                  <option value="COMBO">Combo</option>
                </select>
              </div>
            </div>

            {form.type === 'VOUCHER' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="field-label" htmlFor="promo-code">Mã (4–20 ký tự, in hoa)</label>
                    <input
                      id="promo-code"
                      className="input tnum"
                      value={form.code}
                      onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
                      required
                      maxLength={20}
                      placeholder="VD: SALE20"
                    />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="promo-kind">Cách giảm</label>
                    <select
                      id="promo-kind"
                      className="input"
                      value={form.discountType}
                      onChange={(e) => setForm({ ...form, discountType: e.target.value as DiscountKind })}
                    >
                      <option value="PERCENT">Giảm theo %</option>
                      <option value="AMOUNT">Giảm số tiền cố định</option>
                      <option value="FREESHIP">Miễn phí vận chuyển (shop chịu)</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {form.discountType === 'PERCENT' && (
                    <div>
                      <label className="field-label" htmlFor="promo-percent">% giảm (1–90)</label>
                      <input id="promo-percent" className="input tnum" type="number" min={1} max={90} value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} />
                    </div>
                  )}
                  {form.discountType === 'AMOUNT' && (
                    <div>
                      <label className="field-label" htmlFor="promo-amount">Số tiền giảm (đ)</label>
                      <input id="promo-amount" className="input tnum" type="number" min={1} value={form.discountAmount} onChange={(e) => setForm({ ...form, discountAmount: e.target.value })} />
                    </div>
                  )}
                  {form.discountType !== 'AMOUNT' && (
                    <div>
                      <label className="field-label" htmlFor="promo-max">Giảm tối đa (đ)</label>
                      <input id="promo-max" className="input tnum" type="number" min={1} placeholder="Không giới hạn" value={form.maxDiscount} onChange={(e) => setForm({ ...form, maxDiscount: e.target.value })} />
                    </div>
                  )}
                  <div>
                    <label className="field-label" htmlFor="promo-min">Đơn tối thiểu (đ)</label>
                    <input id="promo-min" className="input tnum" type="number" min={0} placeholder="0" value={form.minOrderValue} onChange={(e) => setForm({ ...form, minOrderValue: e.target.value })} />
                  </div>
                </div>
                {form.discountType === 'FREESHIP' && (
                  <p className="text-xs text-ink-soft">Phí vận chuyển sẽ có từ giai đoạn giao hàng; trước đó mã freeship hợp lệ nhưng giảm 0đ.</p>
                )}
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="field-label" htmlFor="promo-maxuses">Tổng lượt</label>
                    <input id="promo-maxuses" className="input tnum" type="number" min={1} placeholder="Không giới hạn" value={form.maxUses} onChange={(e) => setForm({ ...form, maxUses: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="promo-peruser">Lượt mỗi người</label>
                    <input id="promo-peruser" className="input tnum" type="number" min={1} placeholder="Không giới hạn" value={form.perUserLimit} onChange={(e) => setForm({ ...form, perUserLimit: e.target.value })} />
                  </div>
                  <div>
                    <label className="field-label" htmlFor="promo-audience">Đối tượng</label>
                    <select id="promo-audience" className="input" value={form.audience} onChange={(e) => setForm({ ...form, audience: e.target.value as Audience })}>
                      {(Object.keys(AUDIENCE_LABELS) as Audience[]).map((a) => (
                        <option key={a} value={a}>{AUDIENCE_LABELS[a]}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <fieldset className="flex flex-wrap gap-4 text-sm">
                  <legend className="field-label">Phạm vi</legend>
                  <label className="flex items-center gap-1.5">
                    <input type="radio" name="scope" checked={form.voucherScope === 'SHOP'} onChange={() => setForm({ ...form, voucherScope: 'SHOP' })} /> Toàn shop
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input type="radio" name="scope" checked={form.voucherScope === 'PRODUCTS'} onChange={() => setForm({ ...form, voucherScope: 'PRODUCTS' })} /> Sản phẩm chọn
                  </label>
                </fieldset>
                {form.voucherScope === 'PRODUCTS' && productPicker(form)}
              </>
            )}

            {form.type === 'DISCOUNT' && (
              <>
                <div className="sm:w-1/3">
                  <label className="field-label" htmlFor="promo-percent">% giảm (1–90)</label>
                  <input id="promo-percent" className="input tnum" type="number" min={1} max={90} value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} />
                </div>
                {productPicker(form)}
              </>
            )}

            {form.type === 'FLASH_SALE' && flashEditor(form)}

            {form.type === 'COMBO' && (
              <>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="field-label" htmlFor="combo-type">Kiểu combo</label>
                    <select id="combo-type" className="input" value={form.comboType} onChange={(e) => setForm({ ...form, comboType: e.target.value as ComboKind })}>
                      {(Object.keys(COMBO_LABELS) as ComboKind[]).map((k) => (
                        <option key={k} value={k}>{COMBO_LABELS[k]}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label" htmlFor="combo-buy">
                      {form.comboType === 'BUY_X_GET_Y' ? 'Mua (X)' : form.comboType === 'MULTI_BUY' ? 'Từ số món' : 'Số món mỗi gói'}
                    </label>
                    <input id="combo-buy" className="input tnum" type="number" min={1} value={form.comboBuyQty} onChange={(e) => setForm({ ...form, comboBuyQty: e.target.value })} />
                  </div>
                  {form.comboType === 'BUY_X_GET_Y' && (
                    <div>
                      <label className="field-label" htmlFor="combo-get">Tặng (Y) món rẻ nhất</label>
                      <input id="combo-get" className="input tnum" type="number" min={1} value={form.comboGetQty} onChange={(e) => setForm({ ...form, comboGetQty: e.target.value })} />
                    </div>
                  )}
                  {form.comboType === 'MULTI_BUY' && (
                    <div>
                      <label className="field-label" htmlFor="combo-percent">% giảm thêm</label>
                      <input id="combo-percent" className="input tnum" type="number" min={1} max={90} value={form.comboPercent} onChange={(e) => setForm({ ...form, comboPercent: e.target.value })} />
                    </div>
                  )}
                  {form.comboType === 'BUNDLE_PRICE' && (
                    <div>
                      <label className="field-label" htmlFor="combo-price">Giá cả gói (đ)</label>
                      <input id="combo-price" className="input tnum" type="number" min={1} value={form.comboPrice} onChange={(e) => setForm({ ...form, comboPrice: e.target.value })} />
                    </div>
                  )}
                </div>
                <p className="text-xs text-ink-soft">Sản phẩm đang flash sale không được tính vào combo.</p>
                {productPicker(form)}
              </>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="promo-start">Bắt đầu {form.type === 'FLASH_SALE' && '(bắt buộc)'}</label>
                <input id="promo-start" className="input tnum" type="datetime-local" value={form.startAt} onChange={(e) => setForm({ ...form, startAt: e.target.value })} required={form.type === 'FLASH_SALE'} />
              </div>
              <div>
                <label className="field-label" htmlFor="promo-end">Kết thúc {form.type === 'FLASH_SALE' && '(bắt buộc)'}</label>
                <input id="promo-end" className="input tnum" type="datetime-local" value={form.endAt} onChange={(e) => setForm({ ...form, endAt: e.target.value })} required={form.type === 'FLASH_SALE'} />
              </div>
            </div>

            {problem && <p className="text-xs text-error" role="alert">{problem}</p>}

            <div className="mt-2 flex gap-3">
              <Button variant="ghost" wide onClick={() => setForm(null)}>
                Hủy
              </Button>
              <Button wide loading={createMutation.isPending || updateMutation.isPending} disabled={!!problem} type="submit">
                {form.type === 'FLASH_SALE' && <Zap size={14} aria-hidden />}
                {form.id ? 'Lưu thay đổi' : 'Tạo khuyến mãi'}
              </Button>
            </div>
          </form>
        </WideDialog>
      )}

      {deleting && (
        <Dialog open title="Xóa khuyến mãi" onClose={() => setDeleting(null)}>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Bạn chắc chắn muốn xóa <span className="font-semibold text-ink">{deleting.name}</span>? Khuyến mãi sẽ ngừng áp dụng; đơn đã đặt giữ nguyên giá.
          </p>
          <div className="mt-8 flex gap-3">
            <Button variant="ghost" wide onClick={() => setDeleting(null)}>
              Không, giữ lại
            </Button>
            <Button wide loading={deleteMutation.isPending} onClick={() => deleteMutation.mutate(deleting.id)}>
              Xóa
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
