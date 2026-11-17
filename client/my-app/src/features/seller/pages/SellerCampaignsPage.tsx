import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { CalendarClock, Megaphone, Search } from 'lucide-react';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  catalogControllerSkus,
  sellerCampaignControllerMine,
  sellerCampaignControllerOpen,
  sellerCampaignControllerRegister,
  sellerCampaignControllerWithdraw,
} from '../../../api/hooks';
import type {
  CatalogControllerSkus200ItemsItem,
  SellerCampaignControllerMine200Item,
  SellerCampaignControllerOpen200Item,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { formatVND } from '../../../shared/lib/format';

type Campaign = SellerCampaignControllerOpen200Item;
type Registration = SellerCampaignControllerMine200Item;

const OPEN_KEY = ['/seller/campaigns'] as const;
const REG_KEY = ['/seller/campaigns/registrations'] as const;

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });

const REG_LABEL: Record<Registration['status'], { text: string; cls: string }> = {
  PENDING: { text: 'Chờ duyệt', cls: 'bg-yellow-50 text-yellow-700' },
  APPROVED: { text: 'Đã duyệt', cls: 'bg-green-50 text-green-700' },
  REJECTED: { text: 'Từ chối', cls: 'bg-red-50 text-red-700' },
  WITHDRAWN: { text: 'Đã rút', cls: 'bg-paper-emit text-ink-soft' },
  CANCELLED: { text: 'Chiến dịch hủy', cls: 'bg-paper-emit text-ink-soft' },
};

/** GĐ6.3: shop xem chiến dịch của sàn, đăng ký SKU với giá + số suất, theo dõi kết quả duyệt. */
export function SellerCampaignsPage() {
  const queryClient = useQueryClient();
  const [registerFor, setRegisterFor] = useState<Campaign | null>(null);

  const campaigns = useQuery({ queryKey: OPEN_KEY, queryFn: () => sellerCampaignControllerOpen().then((r) => r.data) });
  const regs = useQuery({ queryKey: REG_KEY, queryFn: () => sellerCampaignControllerMine().then((r) => r.data) });

  const withdraw = useMutation({
    mutationFn: (id: number) => sellerCampaignControllerWithdraw(id),
    onSuccess: () => {
      toast.success('Đã rút đăng ký');
      void queryClient.invalidateQueries({ queryKey: REG_KEY });
      void queryClient.invalidateQueries({ queryKey: OPEN_KEY });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Chiến dịch của sàn</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Đăng ký sản phẩm vào chương trình do sàn tổ chức. Sàn duyệt xong, giá chiến dịch tự áp dụng đúng khung giờ.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="font-semibold text-ink">Đang mở</h2>
        {campaigns.isPending ? (
          <p className="text-sm text-ink-soft">Đang tải…</p>
        ) : campaigns.isError ? (
          <p className="text-sm text-error">{errorMessage(campaigns.error)}</p>
        ) : !campaigns.data?.length ? (
          <div className="rounded-xl bg-white p-8 text-center text-sm text-ink-soft shadow-[var(--shadow-card)]">
            Hiện chưa có chiến dịch nào. Sàn công bố chiến dịch mới sẽ hiện ở đây.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {campaigns.data.map((c) => (
              <article key={c.id} className="rounded-xl bg-white p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-ink">{c.name}</h3>
                    <p className="text-xs text-ink-soft">/events/{c.slug}</p>
                  </div>
                  <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium', c.status === 'RUNNING' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700')}>
                    {c.status === 'RUNNING' ? 'Đang chạy' : 'Sắp diễn ra'}
                  </span>
                </div>
                {c.description && <p className="mt-2 text-sm text-ink-soft">{c.description}</p>}
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <dt className="text-ink-soft">Chạy</dt>
                  <dd className="text-ink">{fmt(c.startAt)} → {fmt(c.endAt)}</dd>
                  <dt className="text-ink-soft">Hạn đăng ký</dt>
                  <dd className="text-ink">{fmt(c.registerEndAt)}</dd>
                  <dt className="text-ink-soft">Điều kiện</dt>
                  <dd className="text-ink">
                    {[
                      c.minDiscountPercent ? `giảm ≥ ${c.minDiscountPercent}%` : null,
                      c.maxPrice ? `giá ≤ ${formatVND(c.maxPrice)}` : null,
                      `≤ ${c.maxSkusPerShop} SKU/shop`,
                      `≤ ${c.maxQuotaPerSku} suất/SKU`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </dd>
                  <dt className="text-ink-soft">Khung giờ</dt>
                  <dd className="text-ink">{c.slots.map((s) => s.label ?? `${fmt(s.startAt)}–${fmt(s.endAt)}`).join(', ')}</dd>
                  <dt className="text-ink-soft">Shop đã đăng ký</dt>
                  <dd className="text-ink">
                    {Object.entries(c.myRegistrations).length
                      ? Object.entries(c.myRegistrations).map(([s, n]) => `${REG_LABEL[s as Registration['status']]?.text ?? s}: ${n}`).join(' · ')
                      : 'Chưa có'}
                  </dd>
                </dl>
                <div className="mt-4 flex justify-end">
                  <Button className="btn--sm" disabled={!c.registrationOpen} onClick={() => setRegisterFor(c)}>
                    {c.registrationOpen ? 'Đăng ký sản phẩm' : 'Ngoài thời gian đăng ký'}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-ink">Đăng ký của shop</h2>
        <div className="overflow-x-auto rounded-xl bg-white shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-paper-emit text-left text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Chiến dịch</th>
                <th className="px-4 py-3 font-medium">Sản phẩm / SKU</th>
                <th className="px-4 py-3 font-medium">Khung giờ</th>
                <th className="px-4 py-3 text-right font-medium">Giá gốc → chiến dịch</th>
                <th className="px-4 py-3 text-right font-medium">Suất</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-emit">
              {(regs.data ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 text-ink">{r.campaign?.name ?? `#${r.campaignId}`}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{r.sku.product.translations[0]?.name ?? `Sản phẩm #${r.productId}`}</div>
                    <div className="text-xs text-ink-soft">{r.sku.value}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-ink-soft">{r.slot.label ?? `${fmt(r.slot.startAt)}–${fmt(r.slot.endAt)}`}</td>
                  <td className="px-4 py-3 text-right">
                    <span className="text-xs text-ink-soft line-through">{formatVND(r.originalPrice)}</span>{' '}
                    <span className="font-semibold text-accent">{formatVND(r.campaignPrice)}</span>
                  </td>
                  <td className="px-4 py-3 text-right text-ink">{r.quota}</td>
                  <td className="px-4 py-3">
                    <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-medium', REG_LABEL[r.status].cls)}>{REG_LABEL[r.status].text}</span>
                    {r.reviewNote && <div className="mt-1 max-w-[220px] text-xs text-ink-soft">{r.reviewNote}</div>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {r.status === 'PENDING' && (
                      <Button variant="ghost" className="btn--sm text-error" disabled={withdraw.isPending} onClick={() => withdraw.mutate(r.id)}>
                        Rút
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {!regs.isPending && !regs.data?.length && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-ink-soft">
                    Shop chưa đăng ký chiến dịch nào.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {registerFor && <RegisterDialog campaign={registerFor} onClose={() => setRegisterFor(null)} />}
    </div>
  );
}

function RegisterDialog({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [q, setQ] = useState('');
  const [sku, setSku] = useState<CatalogControllerSkus200ItemsItem | null>(null);
  const futureSlots = useMemo(() => campaign.slots.filter((s) => new Date(s.startAt) > new Date()), [campaign]);
  const [slotId, setSlotId] = useState<number | null>(futureSlots[0]?.id ?? null);
  const [price, setPrice] = useState('');
  const [quota, setQuota] = useState('');

  const skus = useQuery({
    queryKey: ['/seller/catalog/skus', 'campaign', q],
    queryFn: () => catalogControllerSkus({ q: q || undefined, page: 1, limit: 20 }).then((r) => r.data),
  });

  const priceNum = Number(price);
  const discount = sku && priceNum > 0 ? Math.floor(((sku.price - priceNum) / sku.price) * 100) : null;
  const hint: string[] = [];
  if (sku && priceNum > 0) {
    if (priceNum >= sku.price) hint.push('Giá chiến dịch phải thấp hơn giá bán.');
    else if (campaign.minDiscountPercent && discount !== null && discount < campaign.minDiscountPercent) hint.push(`Cần giảm ít nhất ${campaign.minDiscountPercent}%.`);
    if (campaign.maxPrice && priceNum > campaign.maxPrice) hint.push(`Giá tối đa ${formatVND(campaign.maxPrice)}.`);
  }
  if (sku && Number(quota) > sku.stock) hint.push(`Tồn kho chỉ còn ${sku.stock}.`);

  const submit = useMutation({
    mutationFn: () =>
      sellerCampaignControllerRegister(campaign.id, { slotId: slotId!, skuId: sku!.skuId, campaignPrice: priceNum, quota: Number(quota) }),
    onSuccess: () => {
      toast.success('Đã gửi đăng ký, chờ sàn duyệt');
      void queryClient.invalidateQueries({ queryKey: REG_KEY });
      void queryClient.invalidateQueries({ queryKey: OPEN_KEY });
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const ready = !!sku && !!slotId && Number.isInteger(priceNum) && priceNum > 0 && Number.isInteger(Number(quota)) && Number(quota) > 0;

  return (
    <Dialog open onClose={() => !submit.isPending && onClose()} title={`Đăng ký: ${campaign.name}`}>
      <div className="space-y-4 text-sm">
        <label className="block">
          <span className="mb-1 flex items-center gap-1 font-medium text-ink">
            <CalendarClock size={14} /> Khung giờ
          </span>
          <select className="input w-full" value={slotId ?? ''} onChange={(e) => setSlotId(Number(e.target.value) || null)}>
            {futureSlots.length === 0 && <option value="">Không còn khung giờ chưa bắt đầu</option>}
            {futureSlots.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label ? `${s.label} · ` : ''}
                {fmt(s.startAt)} – {fmt(s.endAt)}
              </option>
            ))}
          </select>
        </label>

        <div>
          <span className="mb-1 block font-medium text-ink">Chọn SKU</span>
          <div className="relative mb-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input className="input w-full pl-8" placeholder="Tìm theo tên, mã SKU" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="max-h-52 overflow-y-auto rounded-lg border border-paper-emit">
            {(skus.data?.items ?? []).map((s) => (
              <button
                type="button"
                key={s.skuId}
                onClick={() => setSku(s)}
                className={clsx(
                  'flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-paper-emit',
                  sku?.skuId === s.skuId && 'bg-accent/10',
                )}
              >
                <span>
                  <span className="block font-medium text-ink">{s.productName}</span>
                  <span className="text-xs text-ink-soft">
                    {s.value} · tồn {s.stock}
                    {s.moderationStatus !== 'APPROVED' || !s.isPublic ? ' · chưa bán trên sàn' : ''}
                  </span>
                </span>
                <span className="whitespace-nowrap text-ink">{formatVND(s.price)}</span>
              </button>
            ))}
            {skus.data && !skus.data.items.length && <p className="px-3 py-4 text-center text-ink-soft">Không tìm thấy SKU</p>}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block font-medium text-ink">Giá chiến dịch (đ)</span>
            <input type="number" min={1} className="input w-full" value={price} onChange={(e) => setPrice(e.target.value)} />
            {discount !== null && discount > 0 && <span className="mt-1 block text-xs text-ink-soft">Giảm {discount}%</span>}
          </label>
          <label className="block">
            <span className="mb-1 block font-medium text-ink">Số suất</span>
            <input type="number" min={1} max={campaign.maxQuotaPerSku} className="input w-full" value={quota} onChange={(e) => setQuota(e.target.value)} />
            <span className="mt-1 block text-xs text-ink-soft">Mỗi người mua tối đa {campaign.perUserLimit} suất</span>
          </label>
        </div>

        {hint.length > 0 && <p className="rounded-lg bg-yellow-50 px-3 py-2 text-xs text-yellow-800">{hint.join(' ')}</p>}

        <div className="flex justify-end gap-2">
          <Button variant="ghost" className="btn--sm" disabled={submit.isPending} onClick={onClose}>
            Hủy
          </Button>
          <Button className="btn--sm flex items-center gap-1" disabled={!ready} loading={submit.isPending} onClick={() => submit.mutate()}>
            <Megaphone size={14} /> Gửi đăng ký
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
