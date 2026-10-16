import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { publicShopPageControllerGet } from '../../api/hooks';
import { formatVND, imageUrl } from '../../lib/format';

const until = (iso: string | null) => (iso ? `HSD: ${new Date(iso).toLocaleDateString('vi-VN')}` : 'Không giới hạn thời gian');

/** GĐ7.7: khối khuyến mãi đang chạy + bộ sưu tập trên trang shop (dữ liệu thật). */
export function ShopPageBlocks({ shopId }: { shopId: number }) {
  const { data } = useQuery({
    queryKey: ['/shops', shopId, 'page'],
    queryFn: () => publicShopPageControllerGet(shopId).then((r) => r.data),
    enabled: shopId > 0,
  });
  if (!data) return null;
  const p = data.promotions;
  const hasPromo = p.vouchers.length + p.discounts.length + p.flashSales.length + p.combos.length + p.campaigns.length > 0;

  const copy = (code: string) => {
    navigator.clipboard?.writeText(code).then(
      () => toast.success(`Đã sao chép mã ${code}`),
      () => toast.message(`Mã: ${code}`),
    );
  };

  return (
    <div className="mb-8 space-y-8">
      {hasPromo && (
        <section>
          <h2 className="mb-4 text-lg font-bold uppercase text-ink">Khuyến mãi đang chạy</h2>
          {p.vouchers.length > 0 && (
            <div className="hide-scrollbar mb-3 flex gap-4 overflow-x-auto pb-2">
              {p.vouchers.map((v) => (
                <div key={v.id} className="relative flex min-w-[280px] items-center gap-4 overflow-hidden rounded-lg border border-accent-soft/30 bg-accent-soft/10 p-4">
                  <div className="absolute bottom-0 left-0 top-0 w-2 border-l-4 border-dashed border-accent" />
                  <div className="flex-1 pl-2">
                    <div className="font-bold text-accent">
                      {v.kind === 'FREESHIP'
                        ? `Freeship${v.maxDiscount ? ` tối đa ${formatVND(v.maxDiscount)}` : ''}`
                        : v.kind === 'PERCENT'
                          ? `Giảm ${v.percent}%${v.maxDiscount ? ` (tối đa ${formatVND(v.maxDiscount)})` : ''}`
                          : `Giảm ${formatVND(v.amount ?? 0)}`}
                    </div>
                    <div className="mt-1 text-xs text-ink-soft">{v.minOrderValue ? `Đơn tối thiểu ${formatVND(v.minOrderValue)}` : 'Không yêu cầu đơn tối thiểu'}</div>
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
            {p.campaigns.map((c) => (
              <Link key={`c${c.id}`} to={`/events/${c.slug}`} className="rounded-full bg-red-50 px-3 py-1 font-medium text-red-700 hover:bg-red-100">
                Tham gia: {c.name}
              </Link>
            ))}
            {p.flashSales
              .filter((f) => !f.fromCampaign)
              .map((f) => (
                <span key={`f${f.id}`} className="rounded-full bg-orange-50 px-3 py-1 text-orange-700">
                  Flash sale: {f.name} · {f.items} sản phẩm
                </span>
              ))}
            {p.discounts.map((d) => (
              <span key={`d${d.id}`} className="rounded-full bg-green-50 px-3 py-1 text-green-700">
                {d.name}: giảm {d.percent}%
              </span>
            ))}
            {p.combos.map((c) => (
              <span key={`m${c.id}`} className="rounded-full bg-purple-50 px-3 py-1 text-purple-700">
                Combo: {c.name}
              </span>
            ))}
          </div>
        </section>
      )}

      {data.collections.map((col) => (
        <section key={col.id}>
          <h2 className="mb-4 text-lg font-bold uppercase text-ink">{col.name}</h2>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
            {col.products.map((prod) => (
              <Link
                key={prod.id}
                to={`/products/${prod.id}`}
                className="group overflow-hidden rounded-xl border border-transparent bg-white shadow-sm hover:border-accent"
              >
                <div className="aspect-square bg-paper-emit">
                  {prod.image && <img src={imageUrl(prod.image)} alt={prod.name} className="h-full w-full object-cover transition-transform group-hover:scale-105" />}
                </div>
                <div className="p-3">
                  <div className="line-clamp-2 text-sm font-medium text-ink group-hover:text-accent">{prod.name}</div>
                  <div className="mt-1 font-bold text-ink">{formatVND(prod.price)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
