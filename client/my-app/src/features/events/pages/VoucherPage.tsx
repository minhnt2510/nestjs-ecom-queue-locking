import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  Sparkles,
  Crown,
  Truck,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
  Gift,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/context/AuthContext';
import { formatVND } from '@/utils/format';
import { tr } from '@/lib/i18n';

interface RewardVoucher {
  id: string;
  code: string;
  title: string;
  description: string;
  minSpend: number;
  discountValue: string;
  type: 'PLATFORM' | 'SHIPPING' | 'SHOP' | 'CASHBACK';
  shopName?: string;
  expiry: string;
  usedPercentage: number;
}

const REWARD_VOUCHERS: RewardVoucher[] = [
  {
    id: 'rv-1',
    code: 'VENDARIA50',
    title: tr('events.voucher_chao_mung_thanh_vien'),
    description: tr('events.giam_50_000d_truc_tiep_cho'),
    minSpend: 350000,
    discountValue: '₫50.000',
    type: 'PLATFORM',
    expiry: tr('events.con_3_ngay'),
    usedPercentage: 68,
  },
  {
    id: 'rv-2',
    code: 'FREESHIPMAX',
    title: tr('events.mien_phi_van_chuyen_toan_quoc'),
    description: tr('events.tro_gia_phi_ship_30_000d'),
    minSpend: 250000,
    discountValue: 'FREESHIP',
    type: 'SHIPPING',
    expiry: tr('events.ap_dung_hom_nay'),
    usedPercentage: 84,
  },
  {
    id: 'rv-3',
    code: 'LUANHIEN15',
    title: tr('events.uu_dai_xuong_lua_an_nhien'),
    description: tr('events.giam_15_toi_da_150_000d'),
    minSpend: 600000,
    discountValue: '15%',
    type: 'SHOP',
    shopName: tr('events.tiem_may_lua_an_nhien'),
    expiry: tr('events.con_5_ngay'),
    usedPercentage: 42,
  },
  {
    id: 'rv-4',
    code: 'DABOHON100',
    title: tr('events.do_da_thu_cong_hon_xua'),
    description: tr('events.giam_100_000d_truc_tiep_khi'),
    minSpend: 1200000,
    discountValue: '₫100.000',
    type: 'SHOP',
    shopName: tr('events.do_da_thu_cong_hon_xua'),
    expiry: tr('events.con_2_ngay'),
    usedPercentage: 55,
  },
  {
    id: 'rv-5',
    code: 'TRASHAN20',
    title: tr('events.tra_huong_viet_co_truyen'),
    description: tr('events.giam_20_000d_cho_hop_tra'),
    minSpend: 200000,
    discountValue: '₫20.000',
    type: 'SHOP',
    shopName: tr('events.tra_huong_viet_co_truyen'),
    expiry: tr('events.ap_dung_hom_nay'),
    usedPercentage: 90,
  },
  {
    id: 'rv-6',
    code: 'VIPCASHBACK',
    title: tr('events.hoan_xu_dac_quyen_hoi_vien'),
    description: tr('events.hoan_10_toi_da_80_000'),
    minSpend: 500000,
    discountValue: '10% XU',
    type: 'CASHBACK',
    expiry: tr('events.het_han_luc_23_59'),
    usedPercentage: 73,
  },
];

export function VoucherPage() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'ALL' | 'PLATFORM' | 'SHIPPING' | 'SHOP' | 'CASHBACK'>('ALL');
  const [savedCodes, setSavedCodes] = useState<Record<string, boolean>>({});

  const handleSaveVoucher = (code: string) => {
    navigator.clipboard.writeText(code);
    setSavedCodes((prev) => ({ ...prev, [code]: true }));
    toast.success(tr('events.da_luu_ma_vao_vi_ban', { code: code }));
  };

  const filteredVouchers = REWARD_VOUCHERS.filter((v) => {
    if (activeTab === 'ALL') return true;
    return v.type === activeTab;
  });

  return (
    <div className="min-h-screen bg-body-bg py-8 pb-16">
      <div className="mx-auto max-w-7xl px-4 space-y-8">
        {/* ── 1. Hero Header Đậm chất Đặc Quyền Vendaria ── */}
        <div className="relative overflow-hidden rounded-lg bg-ink p-8 text-white">
          <div className="absolute right-0 top-0 -mt-10 -mr-10 h-64 w-64 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-xs border border-white/15">
              <Sparkles size={14} className="text-accent" />
              <span>{tr('events.trung_tam_dac_quyen_thuong_hoi')}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight font-display">
              {tr('events.dac_quyen_hoi_vien_vendaria')}
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              {tr('events.thu_thap_ma_giam_gia_doc')}
            </p>
          </div>
        </div>

        {/* ── 2. Thẻ Hạng Thành Viên & Tiến Trình Tích Điểm ── */}
        <div className="rounded-xl border border-line bg-white p-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
            <div className="flex items-center gap-3.5">
              <div className="grid h-12 w-12 place-items-center rounded-xl bg-accent/10 text-accent border border-accent/20 shadow-xs">
                <Crown size={24} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-ink">
                    {user ? user.name : tr('events.khach_quy')}
                  </h3>
                  <span className="rounded-full bg-accent text-white px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase">
                    {tr('events.hoi_vien_vang')}
                  </span>
                </div>
                <p className="text-xs text-ink-soft mt-0.5">
                  {tr('events.tich_luy')} <strong>{tr('events.2_450_5_000_diem')}</strong> {tr('events.de_thang_hang')} <strong>{tr('events.hoi_vien_kim_cuong')}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/orders"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink-soft hover:text-accent hover:border-accent transition-colors shadow-xs"
              >
                {tr('events.lich_su_tich_diem')}
              </Link>
              <Link
                to="/cart"
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-accent-strong transition-colors"
              >
                {tr('events.vao_gio_hang')} <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {/* Thanh tiến trình hạng */}
          <div className="mt-5 space-y-2">
            <div className="h-2 w-full overflow-hidden rounded-full bg-paper-emit">
              <div
                className="h-full rounded-full bg-accent transition-all duration-500"
                style={{ width: '49%' }}
              />
            </div>
            <div className="grid grid-cols-4 text-center text-xs font-medium text-ink-soft">
              <div className="text-left font-bold text-ink">{tr('events.dong_0d')}</div>
              <div>{tr('events.bac_1_000d')}</div>
              <div className="font-bold text-accent">{tr('events.vang_2_500d')}</div>
              <div className="text-right">{tr('events.kim_cuong_5_000d')}</div>
            </div>
          </div>
        </div>

        {/* ── 3. Tabs Phân Loại Voucher ── */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Ticket size={18} className="text-accent" />
              <h2 className="text-base font-bold text-ink uppercase tracking-wide">
                {tr('events.kho_voucher_co_the_luu_hom')}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {(
                [
                  { key: 'ALL', label: tr('events.tat_ca') },
                  { key: 'PLATFORM', label: tr('events.voucher_san') },
                  { key: 'SHIPPING', label: 'Freeship' },
                  { key: 'SHOP', label: tr('events.xuong_thu_cong') },
                  { key: 'CASHBACK', label: tr('events.hoan_xu') },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    activeTab === tab.key
                      ? 'bg-ink text-white'
                      : 'bg-white border border-line text-ink-soft hover:text-ink hover:border-line-strong'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Lưới Voucher */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredVouchers.map((v) => {
              const isSaved = !!savedCodes[v.code];

              return (
                <div
                  key={v.id}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-line bg-white p-5 shadow-xs transition-all hover:border-accent hover:shadow-md"
                >
                  {/* Cạnh lượn sóng giả vé coupon */}
                  <div className="absolute -left-2.5 top-1/2 -mt-2.5 h-5 w-5 rounded-full border border-line bg-body-bg" />
                  <div className="absolute -right-2.5 top-1/2 -mt-2.5 h-5 w-5 rounded-full border border-line bg-body-bg" />

                  <div>
                    {/* Header voucher */}
                    <div className="flex items-start justify-between gap-2 border-b border-line/60 pb-3">
                      <div>
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            v.type === 'PLATFORM'
                              ? 'bg-ink text-white'
                              : v.type === 'SHIPPING'
                                ? 'bg-success/15 text-success'
                                : v.type === 'CASHBACK'
                                  ? 'bg-gold/15 text-gold-strong'
                                  : 'bg-accent/10 text-accent'
                          }`}
                        >
                          {v.type === 'PLATFORM'
                            ? tr('events.voucher_san_2')
                            : v.type === 'SHIPPING'
                              ? tr('events.mien_phi_ship')
                              : v.type === 'CASHBACK'
                                ? tr('events.hoan_xu_2')
                                : v.shopName || 'SHOP'}
                        </span>
                        <h4 className="mt-2 text-sm font-bold text-ink leading-snug">
                          {v.title}
                        </h4>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="tnum text-lg font-black text-accent block">
                          {v.discountValue}
                        </span>
                        <span className="text-[10px] text-ink-soft">
                          {tr('events.don_tu')} {formatVND(v.minSpend)}
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 text-xs text-ink-soft leading-relaxed">
                      {v.description}
                    </p>
                  </div>

                  {/* Footer & Nút Lưu */}
                  <div className="mt-4 pt-3 border-t border-dashed border-line flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1 text-[11px] font-mono text-ink-soft">
                        <Clock size={11} className="text-accent" />
                        <span>{v.expiry}</span>
                      </div>
                      <div className="text-[10px] text-ink-soft">
                        {tr('events.da_dung')} <strong>{v.usedPercentage}%</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSaveVoucher(v.code)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all cursor-pointer shadow-xs ${
                          isSaved
                            ? 'bg-success text-white'
                            : 'bg-accent text-white hover:bg-accent-strong'
                        }`}
                      >
                        {isSaved ? (
                          <>
                            <Check size={13} />
                            {tr('events.da_luu')}
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            {tr('events.luu_ma')}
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

        {/* ── 4. Quyền Lợi Minh Bạch ── */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          <div className="flex items-center gap-3.5 rounded-xl border border-line bg-white p-4 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent/10 text-accent shrink-0">
              <Truck size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-ink">{tr('events.giao_hang_truc_tiep')}</h4>
              <p className="text-[11px] text-ink-soft mt-0.5">{tr('events.toi_uu_van_chuyen_tu_chinh')}</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-line bg-white p-4 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent/10 text-accent shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-ink">{tr('events.cam_ket_chinh_hang')}</h4>
              <p className="text-[11px] text-ink-soft mt-0.5">{tr('events.100_nghe_nhan_va_thuong_hieu')}</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-line bg-white p-4 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent/10 text-accent shrink-0">
              <Gift size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-ink">{tr('events.tich_diem_thang_hang')}</h4>
              <p className="text-[11px] text-ink-soft mt-0.5">{tr('events.cang_mua_sam_nhieu_chiet_khau')}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
