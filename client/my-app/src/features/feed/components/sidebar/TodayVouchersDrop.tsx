import { useState } from 'react';
import { Ticket, Check, Copy, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { tr } from '@/lib/i18n';

interface VoucherItem {
  id: string;
  code: string;
  title: string;
  description: string;
  minSpend: string;
  discount: string;
  badge: 'SÀN' | 'SHOP';
  expiry: string;
  shopName?: string;
}

const DAILY_VOUCHERS: VoucherItem[] = [
  {
    id: 'v1',
    code: 'CHAIN50',
    title: tr('feed.voucher_san_sales_chain'),
    description: tr('feed.giam_50_000d_cho_don_hang'),
    minSpend: tr('feed.don_tu_300_000d'),
    discount: tr('feed.50_000d'),
    badge: 'SÀN',
    expiry: tr('feed.het_han_luc_23_59'),
  },
  {
    id: 'v2',
    code: 'FREESHIPX',
    title: tr('feed.mien_phi_van_chuyen'),
    description: tr('feed.tro_gia_ship_toi_da_30'),
    minSpend: tr('feed.don_tu_150_000d'),
    discount: 'Freeship',
    badge: 'SÀN',
    expiry: tr('feed.con_4_gio'),
  },
  {
    id: 'v3',
    code: 'LUAXINH15',
    title: tr('feed.tiem_may_lua_an_nhien'),
    description: tr('feed.giam_15_toi_da_120_000d'),
    minSpend: tr('feed.don_tu_500_000d'),
    discount: '15%',
    badge: 'SHOP',
    shopName: tr('feed.tiem_may_lua_an_nhien'),
    expiry: tr('feed.het_han_hom_nay'),
  },
  {
    id: 'v4',
    code: 'DABOHON10',
    title: tr('feed.do_da_thu_cong_hon_xua'),
    description: tr('feed.giam_100_000d_truc_tiep_khi'),
    minSpend: tr('feed.don_tu_1_000_000d'),
    discount: tr('feed.100_000d'),
    badge: 'SHOP',
    shopName: tr('feed.do_da_thu_cong_hon_xua'),
    expiry: tr('feed.het_han_luc_23_59'),
  },
];

export function TodayVouchersDrop() {
  const [savedVouchers, setSavedVouchers] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('saved_vouchers');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const handleSave = (voucher: VoucherItem) => {
    const next = { ...savedVouchers, [voucher.id]: true };
    setSavedVouchers(next);
    try {
      localStorage.setItem('saved_vouchers', JSON.stringify(next));
    } catch {
      /* bỏ qua: trình duyệt chặn localStorage */
    }
    navigator.clipboard?.writeText(voucher.code);
    toast.success(tr('feed.da_luu_ma_vao_vi_voucher', { code: voucher.code }));
  };

  return (
    <div className="rounded-sm border border-line bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5 pb-2.5 border-b border-line/40">
        <div className="flex items-center gap-2">
          <Ticket size={16} className="text-accent" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
            {tr('feed.voucher_hom_nay_luu_1_cham')}
          </h3>
          <span className="rounded-xs bg-paper-emit border border-line px-1.5 py-0.2 text-[10px] font-semibold text-ink-soft">
            {tr('feed.ap_dung_thanh_toan')}
          </span>
        </div>

        <div className="flex items-center gap-1 text-[11px] text-ink-soft">
          <Clock size={12} />
          <span>{tr('feed.lam_moi_moi_ngay_luc_00')}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {DAILY_VOUCHERS.map((v) => {
          const isSaved = !!savedVouchers[v.id];

          return (
            <div
              key={v.id}
              className="flex items-stretch overflow-hidden rounded-xs border border-line bg-paper-emit/30 transition-colors hover:border-line-strong"
            >
              {/* Left ticket stub */}
              <div className="flex flex-col items-center justify-center border-r border-dashed border-line bg-paper-emit px-3 py-2 text-center select-none shrink-0">
                <span className="text-[9px] font-bold uppercase tracking-wider text-ink-soft">
                  {v.badge === 'SÀN' ? tr('feed.san') : v.badge}
                </span>
                <span className="font-display text-sm font-bold text-accent leading-tight mt-0.5">
                  {v.discount}
                </span>
              </div>

              {/* Ticket content */}
              <div className="flex flex-1 flex-col justify-between p-2.5 min-w-0">
                <div>
                  <h4 className="truncate text-xs font-semibold text-ink">
                    {v.title}
                  </h4>
                  <p className="mt-0.5 line-clamp-2 text-[10px] text-ink-soft leading-snug">
                    {v.description}
                  </p>
                </div>

                <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-line/40">
                  <span className="text-[9px] text-ink-soft">
                    {v.expiry}
                  </span>

                  {/* Nút Lưu Mã: Đồng nhất 100% */}
                  <button
                    type="button"
                    onClick={() => handleSave(v)}
                    className={`inline-flex items-center gap-1 rounded-xs px-2.5 py-1 text-[10px] font-semibold transition-colors cursor-pointer ${
                      isSaved
                        ? 'bg-paper-emit text-ink-soft border border-line cursor-default'
                        : 'bg-accent text-white hover:bg-accent-strong'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <Check size={11} className="text-accent" />
                        <span>{tr('feed.da_luu')}</span>
                      </>
                    ) : (
                      <>
                        <Copy size={11} />
                        <span>{tr('feed.luu_ma')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
