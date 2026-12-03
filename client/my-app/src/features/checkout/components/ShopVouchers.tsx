import { useState } from 'react';
import {
  BadgePercent,
  Flame,
  ChevronDown,
  ChevronUp,
  X
} from 'lucide-react';
import clsx from 'clsx';
import { formatVND } from '@/utils/format';
import { type Quote, offerText } from '@/features/checkout/utils/cartPricing';
import { tr } from '@/lib/i18n';

/** Voucher của một shop trong giỏ: chọn từ danh sách hoặc bỏ mã đang áp. */
export /** Voucher của một shop trong giỏ: chọn từ danh sách hoặc bỏ mã đang áp. */
function ShopVouchers({
  shopId,
  quote,
  codes,
  onAdd,
  onRemove,
}: {
  shopId: number;
  quote: Quote | undefined;
  codes: string[];
  onAdd: (code: string) => void;
  onRemove: (code: string) => void;
}) {
  const [open, setOpen] = useState(true);
  if (!quote) return null;
  const shop = quote.shops.find((s) => s.shopId === shopId);
  const offers = quote.offers.filter((o) => o.shopId === shopId);
  const applied = [shop?.voucher, shop?.freeship].filter((v): v is NonNullable<typeof v> => !!v);
  const errors = quote.voucherErrors.filter((e) => offers.some((o) => o.code === e.code));
  if (!shop || (offers.length === 0 && applied.length === 0 && shop.combos.length === 0)) return null;
  return (
    <div className="border-t border-line bg-paper-emit/40 px-4 py-3 text-xs">
      {shop.combos.map((c) => (
        <p key={c.promotionId} className="flex items-center gap-1.5 font-semibold text-success">
          <Flame size={13} aria-hidden /> {c.name}: -{formatVND(c.discount)}
        </p>
      ))}
      {applied.map((v) => (
        <p key={v.promotionId} className="mt-1 flex items-center gap-1.5">
          <BadgePercent size={13} className="text-accent" aria-hidden />
          <span className="tnum font-bold text-accent">{v.code}</span>
          <span className="text-ink-soft">{v.discount > 0 ? `-${formatVND(v.discount)}` : tr('checkout.da_ap_dung')}</span>
          <button type="button" className="ml-1 text-ink-soft hover:text-error" aria-label={tr('checkout.bo_ma', { code: v.code })} onClick={() => onRemove(v.code ?? '')}>
            <X size={12} aria-hidden />
          </button>
        </p>
      ))}
      {errors.map((e) => (
        <p key={e.code} className="mt-1 flex items-center gap-1.5 text-error">
          <span className="tnum font-bold">{e.code}</span> {e.reason}
          <button type="button" className="ml-1 hover:opacity-70" aria-label={tr('checkout.bo_ma', { code: e.code })} onClick={() => onRemove(e.code)}>
            <X size={12} aria-hidden />
          </button>
        </p>
      ))}
      {offers.length > 0 && (
        <button type="button" className="mt-1.5 inline-flex items-center gap-1 font-semibold text-accent hover:underline" onClick={() => setOpen((v) => !v)}>
          <BadgePercent size={13} aria-hidden /> {tr('checkout.voucher_cua_shop')}{offers.length}) {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      )}
      {open && (
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {offers.map((o) => {
            const using = codes.includes(o.code);
            return (
              <li key={o.promotionId} className={clsx('flex items-center justify-between gap-2 rounded-md border bg-white px-2.5 py-2', using ? 'border-accent' : 'border-line')}>
                <span className="min-w-0">
                  <span className="tnum block font-bold text-ink">{o.code} <span className="font-normal text-ink-soft">· {o.name}</span></span>
                  <span className="block text-ink-soft">{offerText(o)}</span>
                  {!o.eligible && o.reason && <span className="block text-error">{o.reason}</span>}
                </span>
                <button
                  type="button"
                  className="btn btn--sm btn--ghost shrink-0"
                  disabled={!o.eligible && !using}
                  onClick={() => (using ? onRemove(o.code) : onAdd(o.code))}
                >
                  <span className="btn-label">{using ? tr('checkout.bo') : tr('checkout.dung')}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
