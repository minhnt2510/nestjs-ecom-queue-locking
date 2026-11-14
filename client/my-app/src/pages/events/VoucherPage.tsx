import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Ticket,
  Sparkles,
  Award,
  Crown,
  Truck,
  Copy,
  Check,
  ArrowRight,
  ShieldCheck,
  Flame,
  Gift,
  Clock,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/AuthContext';
import { formatVND } from '../../lib/format';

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
    title: 'Voucher Chào Mừng Thành Viên',
    description: 'Giảm 50.000đ trực tiếp cho đơn hàng từ 350.000đ toàn sàn.',
    minSpend: 350000,
    discountValue: '₫50.000',
    type: 'PLATFORM',
    expiry: 'Còn 3 ngày',
    usedPercentage: 68,
  },
  {
    id: 'rv-2',
    code: 'FREESHIPMAX',
    title: 'Miễn Phí Vận Chuyển Toàn Quốc',
    description: 'Trợ giá phí ship 30.000đ cho đơn hàng đa gian hàng từ 250.000đ.',
    minSpend: 250000,
    discountValue: 'FREESHIP',
    type: 'SHIPPING',
    expiry: 'Áp dụng hôm nay',
    usedPercentage: 84,
  },
  {
    id: 'rv-3',
    code: 'LUANHIEN15',
    title: 'Ưu Đãi Xưởng Lụa An Nhiên',
    description: 'Giảm 15% tối đa 150.000đ khi mua váy lụa satin silk và khăn lụa tơ tằm.',
    minSpend: 600000,
    discountValue: '15%',
    type: 'SHOP',
    shopName: 'Tiệm May Lụa An Nhiên',
    expiry: 'Còn 5 ngày',
    usedPercentage: 42,
  },
  {
    id: 'rv-4',
    code: 'DABOHON100',
    title: 'Đồ Da Thủ Công Hồn Xưa',
    description: 'Giảm 100.000đ trực tiếp khi đặt giày Oxford bespoke hoặc túi da duffle.',
    minSpend: 1200000,
    discountValue: '₫100.000',
    type: 'SHOP',
    shopName: 'Đồ Da Thủ Công Hồn Xưa',
    expiry: 'Còn 2 ngày',
    usedPercentage: 55,
  },
  {
    id: 'rv-5',
    code: 'TRASHAN20',
    title: 'Trà Hương Việt Cổ Truyền',
    description: 'Giảm 20.000đ cho hộp trà Shan Tuyết cổ thụ Hà Giang 250g.',
    minSpend: 200000,
    discountValue: '₫20.000',
    type: 'SHOP',
    shopName: 'Trà Hương Việt Cổ Truyền',
    expiry: 'Áp dụng hôm nay',
    usedPercentage: 90,
  },
  {
    id: 'rv-6',
    code: 'VIPCASHBACK',
    title: 'Hoàn Xu Đặc Quyền Hội Viên',
    description: 'Hoàn 10% tối đa 80.000 xu cho mọi đơn hàng thời trang & nước hoa niche.',
    minSpend: 500000,
    discountValue: '10% XU',
    type: 'CASHBACK',
    expiry: 'Hết hạn lúc 23:59',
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
    toast.success(`Đã lưu mã "${code}" vào ví! Bạn có thể dán tại trang thanh toán.`);
  };

  const filteredVouchers = REWARD_VOUCHERS.filter((v) => {
    if (activeTab === 'ALL') return true;
    return v.type === activeTab;
  });

  return (
    <div className="min-h-screen bg-body-bg py-8 pb-16">
      <div className="mx-auto max-w-7xl px-4 space-y-8">
        {/* ── 1. Hero Header Đậm chất Đặc Quyền Vendaria ── */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-ink via-ink/95 to-accent-strong p-8 text-white shadow-lg border border-line-strong">
          <div className="absolute right-0 top-0 -mt-10 -mr-10 h-64 w-64 rounded-full bg-accent/20 blur-3xl pointer-events-none" />
          <div className="relative z-10 max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold backdrop-blur-xs border border-white/15">
              <Sparkles size={14} className="text-accent" />
              <span>Trung Tâm Đặc Quyền & Thưởng Hội Viên</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight font-display">
              Đặc Quyền Hội Viên Vendaria
            </h1>
            <p className="text-sm text-white/80 leading-relaxed">
              Thu thập mã giảm giá độc quyền, miễn phí vận chuyển toàn sàn và tận hưởng ưu đãi trực tiếp từ các xưởng chế tác thủ công danh tiếng.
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
                    {user ? user.name : 'Khách Quý'}
                  </h3>
                  <span className="rounded-full bg-accent text-white px-2.5 py-0.5 text-[11px] font-extrabold tracking-wider uppercase">
                    Hội Viên Vàng
                  </span>
                </div>
                <p className="text-xs text-ink-soft mt-0.5">
                  Tích lũy <strong>2.450 / 5.000 điểm</strong> để thăng hạng <strong>Hội Viên Kim Cương</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/orders"
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink-soft hover:text-accent hover:border-accent transition-colors shadow-xs"
              >
                Lịch sử tích điểm
              </Link>
              <Link
                to="/cart"
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-accent-strong transition-colors"
              >
                Vào Giỏ Hàng <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {/* Thanh tiến trình hạng */}
          <div className="mt-5 space-y-2">
            <div className="h-2 w-full overflow-hidden rounded-full bg-paper-emit">
              <div
                className="h-full rounded-full bg-gradient-to-r from-accent to-accent-strong transition-all duration-500"
                style={{ width: '49%' }}
              />
            </div>
            <div className="grid grid-cols-4 text-center text-xs font-medium text-ink-soft">
              <div className="text-left font-bold text-ink">Đồng (0đ)</div>
              <div>Bạc (1.000đ)</div>
              <div className="font-bold text-accent">Vàng (2.500đ)</div>
              <div className="text-right">Kim Cương (5.000đ)</div>
            </div>
          </div>
        </div>

        {/* ── 3. Tabs Phân Loại Voucher ── */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <Ticket size={18} className="text-accent" />
              <h2 className="text-base font-bold text-ink uppercase tracking-wide">
                Kho Voucher Có Thể Lưu Hôm Nay
              </h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {(
                [
                  { key: 'ALL', label: 'Tất Cả' },
                  { key: 'PLATFORM', label: 'Voucher Sàn' },
                  { key: 'SHIPPING', label: 'Freeship' },
                  { key: 'SHOP', label: 'Xưởng Thủ Công' },
                  { key: 'CASHBACK', label: 'Hoàn Xu' },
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
                                  ? 'bg-amber-500/15 text-amber-700'
                                  : 'bg-accent/10 text-accent'
                          }`}
                        >
                          {v.type === 'PLATFORM'
                            ? 'VOUCHER SÀN'
                            : v.type === 'SHIPPING'
                              ? 'MIỄN PHÍ SHIP'
                              : v.type === 'CASHBACK'
                                ? 'HOÀN XU'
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
                          Đơn từ {formatVND(v.minSpend)}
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
                        Đã dùng <strong>{v.usedPercentage}%</strong>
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
                            Đã Lưu
                          </>
                        ) : (
                          <>
                            <Copy size={13} />
                            Lưu Mã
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
              <h4 className="text-xs font-bold text-ink">Giao Hàng Trực Tiếp</h4>
              <p className="text-[11px] text-ink-soft mt-0.5">Tối ưu vận chuyển từ chính xưởng chế tác.</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-line bg-white p-4 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent/10 text-accent shrink-0">
              <ShieldCheck size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-ink">Cam Kết Chính Hãng</h4>
              <p className="text-[11px] text-ink-soft mt-0.5">100% nghệ nhân và thương hiệu được kiểm định.</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 rounded-xl border border-line bg-white p-4 shadow-xs">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-accent/10 text-accent shrink-0">
              <Gift size={20} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-ink">Tích Điểm Thăng Hạng</h4>
              <p className="text-[11px] text-ink-soft mt-0.5">Càng mua sắm nhiều, chiết khấu voucher càng cao.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
