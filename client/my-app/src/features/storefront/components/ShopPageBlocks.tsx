import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { publicShopPageControllerGet } from '@/api/hooks';
import { formatVND } from '@/utils/format';
import { tr } from '@/lib/i18n';

const until = (iso: string | null) => (iso ? `HSD: ${new Date(iso).toLocaleDateString('vi-VN')}` : tr('storefront.khong_gioi_han_thoi_gian'));

/** GĐ7.7: khối khuyến mãi đang chạy + bộ sưu tập trên trang shop (dữ liệu thật). */
export function ShopPageBlocks({ shopId }: { shopId: number }) {
  const { data } = useQuery({
    queryKey: ['/shops', shopId, 'page'],
    queryFn: () => publicShopPageControllerGet(shopId).then((r) => r.data),
    enabled: shopId > 0,
  });
  if (!data) return null;
  const p = data.promotions;
  const hasPromo = p.vouchers.length + p.discounts.length + p.flashSales.length + p.combos.length > 0;

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).then(
      () => toast.success(tr('storefront.da_sao_chep_ma', { code: code })),
      () => toast.message(tr('storefront.ma', { code: code })),
    );
  };

  return (
    <div className="mb-8 space-y-8">
      {hasPromo && (
        <section>
          <h2 className="mb-4 text-lg font-bold uppercase text-ink">{tr('storefront.khuyen_mai_dang_chay')}</h2>
          {p.vouchers.length > 0 && (
            <div className="hide-scrollbar mb-3 flex gap-4 overflow-x-auto pb-2">
              {p.vouchers.map((v) => (
                <div key={v.id} className="relative flex min-w-[280px] items-center gap-4 overflow-hidden rounded-lg border border-accent-soft/30 bg-accent-soft/10 p-4">
                  <div className="absolute bottom-0 left-0 top-0 w-2 border-l-4 border-dashed border-accent" />
                  <div className="flex-1 pl-2">
                    <div className="font-bold text-accent">
                      {v.kind === 'FREESHIP'
                        ? `Freeship${v.maxDiscount ? tr('storefront.toi_da', { v: formatVND(v.maxDiscount) }) : ''}`
                        : v.kind === 'PERCENT'
                          ? tr('storefront.giam', { percent: v.percent, v: v.maxDiscount ? tr('storefront.toi_da_2', { v: formatVND(v.maxDiscount) }) : '' })
                          : tr('storefront.giam_2', { v: formatVND(v.amount ?? 0) })}
                    </div>
                    <div className="mt-1 text-xs text-ink-soft">{v.minOrderValue ? tr('storefront.don_toi_thieu', { v: formatVND(v.minOrderValue) }) : tr('storefront.khong_yeu_cau_don_toi_thieu')}</div>
                    <div className="mt-0.5 text-xs text-ink-soft">{until(v.endAt)}</div>
                  </div>
                  <button onClick={() => copy(v.code)} className="shrink-0 rounded bg-accent px-3 py-1.5 font-mono text-xs font-semibold text-white">
                    {v.code}
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2 text-sm">
            {p.flashSales.map((f) => (
                <span key={`f${f.id}`} className="rounded-full bg-gold-soft px-3 py-1 text-gold-strong">
                  Flash sale: {f.name} · {f.items} {tr('storefront.san_pham')}
                </span>
              ))}
            {p.discounts.map((d) => (
              <span key={`d${d.id}`} className="rounded-full bg-success/10 px-3 py-1 text-success">
                {d.name}{tr('storefront.giam_3')} {d.percent}%
              </span>
            ))}
            {p.combos.map((c) => (
              <span key={`m${c.id}`} className="rounded-full bg-paper-emit px-3 py-1 text-ink">
                Combo: {c.name}
              </span>
            ))}
          </div>
        </section>
      )}

    </div>
  );
}
