import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { Clock } from 'lucide-react';
import { publicCampaignControllerBySlug } from '../../../api/hooks';
import type { PublicCampaignControllerBySlug200 } from '../../../api/hooks';
import { formatVND, imageUrl } from '../../../shared/lib/format';

type Campaign = NonNullable<PublicCampaignControllerBySlug200>;

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

function countdown(to: number, now: number) {
  const s = Math.max(0, Math.floor((to - now) / 1000));
  const d = Math.floor(s / 86_400);
  const hms = [Math.floor((s % 86_400) / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(' : ');
  return d ? `${d} ngày ${hms}` : hms;
}

export function useCampaign(slug: string) {
  return useQuery({
    queryKey: ['/campaigns/by-slug', slug],
    queryFn: () => publicCampaignControllerBySlug(slug).then((r) => r.data),
    refetchInterval: 60_000,
  });
}

/**
 * GĐ6.5: khối chiến dịch sàn cho trang `/events/<slug>` — đếm ngược, khung giờ, SKU đã duyệt với giá
 * chiến dịch và số suất đã bán (dữ liệu thật; giá ở giỏ hàng đi qua PricingService như flash sale).
 */
export function CampaignEventBlock({ slug, emptyText }: { slug: string; emptyText?: string }) {
  const { data, isPending, isError } = useCampaign(slug);
  if (isPending) return <div className="h-40 animate-pulse rounded-xl bg-white" />;
  if (isError) return <p className="rounded-xl bg-white p-6 text-center text-sm text-error">Không tải được chiến dịch. Vui lòng thử lại sau.</p>;
  if (!data) {
    return (
      <div className="rounded-xl border border-line bg-white p-10 text-center">
        <p className="font-semibold text-ink">Chưa có chiến dịch nào đang diễn ra</p>
        <p className="mt-1 text-sm text-ink-soft">{emptyText ?? 'Sàn sẽ công bố chương trình mới tại đây. Hãy quay lại sau nhé!'}</p>
      </div>
    );
  }
  return <CampaignView campaign={data} />;
}

function CampaignView({ campaign }: { campaign: Campaign }) {
  const now = useNow();
  const live = campaign.slots.find((s) => s.live);
  const [slotId, setSlotId] = useState<number | null>(null);
  const current = slotId ?? live?.id ?? campaign.slots.find((s) => new Date(s.endAt).getTime() > now)?.id ?? campaign.slots[0]?.id;
  const slot = campaign.slots.find((s) => s.id === current);
  const items = useMemo(() => campaign.items.filter((i) => i.slotId === current), [campaign, current]);
  const slotStart = slot ? new Date(slot.startAt).getTime() : 0;
  const slotEnd = slot ? new Date(slot.endAt).getTime() : 0;
  const running = now >= slotStart && now <= slotEnd;

  return (
    <div className="space-y-5">
      <div className="flex flex-col items-center gap-2 rounded-xl bg-white p-5 text-center shadow-sm">
        <h2 className="text-xl font-bold text-ink">{campaign.name}</h2>
        {campaign.description && <p className="max-w-2xl text-sm text-ink-soft">{campaign.description}</p>}
        {slot && (
          <div className="mt-1 flex items-center gap-2 rounded-full bg-red-50 px-4 py-1.5 font-mono text-sm font-bold text-red-600">
            <Clock size={16} />
            {running ? 'Kết thúc sau' : now < slotStart ? 'Bắt đầu sau' : 'Đã kết thúc'}
            {now <= slotEnd && <span>{countdown(running ? slotEnd : slotStart, now)}</span>}
          </div>
        )}
      </div>

      {campaign.slots.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2">
          {campaign.slots.map((s) => {
            const start = new Date(s.startAt);
            const ended = new Date(s.endAt).getTime() < now;
            return (
              <button
                key={s.id}
                onClick={() => setSlotId(s.id)}
                className={clsx(
                  'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
                  s.id === current ? 'bg-red-500 text-white' : 'bg-white text-ink hover:bg-red-50',
                  ended && s.id !== current && 'opacity-50',
                )}
              >
                <span className="block">{s.label ?? start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
                <span className="block text-[11px] opacity-80">{s.live ? 'Đang diễn ra' : ended ? 'Đã kết thúc' : start.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}</span>
              </button>
            );
          })}
        </div>
      )}

      {items.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-sm text-ink-soft">Khung giờ này chưa có sản phẩm.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
          {items.map((i) => {
            const pct = i.quota ? Math.min(100, Math.round((i.sold / i.quota) * 100)) : 0;
            const soldOut = i.sold >= i.quota;
            const off = i.price > 0 ? Math.round(((i.price - i.campaignPrice) / i.price) * 100) : 0;
            return (
              <Link
                key={`${i.slotId}-${i.skuId}`}
                to={`/products/${i.productId}`}
                className="group flex flex-col overflow-hidden rounded-xl border border-transparent bg-white shadow-sm transition-all hover:border-accent hover:shadow-md"
              >
                <div className="relative aspect-square bg-paper-emit">
                  {i.image && <img src={imageUrl(i.image)} alt={i.productName} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />}
                  {off > 0 && <span className="absolute left-0 top-0 rounded-br-lg bg-red-500 px-2 py-1 text-xs font-bold text-white">-{off}%</span>}
                </div>
                <div className="flex flex-1 flex-col p-3">
                  <h3 className="mb-1 line-clamp-2 text-sm font-medium text-ink group-hover:text-accent">{i.productName}</h3>
                  <p className="mb-2 text-xs text-ink-soft">{i.skuValue}</p>
                  <div className="mt-auto">
                    <div className="text-lg font-bold text-red-500">{formatVND(i.campaignPrice)}</div>
                    <div className="mb-2 text-xs text-ink-soft line-through">{formatVND(i.price)}</div>
                    <div className="relative flex h-4 w-full items-center justify-center overflow-hidden rounded-full bg-red-100">
                      <div className="absolute left-0 top-0 h-full bg-gradient-to-r from-red-500 to-orange-400" style={{ width: `${pct}%` }} />
                      <span className="relative z-10 text-[10px] font-bold uppercase text-white drop-shadow">
                        {soldOut ? 'Hết suất' : running ? `Đã bán ${i.sold}/${i.quota}` : `${i.quota} suất`}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Trang sự kiện chỉ gồm tiêu đề + khối chiến dịch (thay các trang "đang phát triển"). */
export function CampaignEventPage({ slug, title, subtitle, gradient }: { slug: string; title: string; subtitle: string; gradient: string }) {
  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <div className={clsx('bg-gradient-to-r text-white', gradient)}>
        <div className="mx-auto flex max-w-7xl flex-col items-center px-4 py-10 text-center">
          <h1 className="text-3xl font-extrabold uppercase tracking-tight">{title}</h1>
          <p className="mt-2 max-w-2xl opacity-90">{subtitle}</p>
        </div>
      </div>
      <div className="mx-auto mt-8 max-w-7xl px-4">
        <CampaignEventBlock slug={slug} />
      </div>
    </div>
  );
}
