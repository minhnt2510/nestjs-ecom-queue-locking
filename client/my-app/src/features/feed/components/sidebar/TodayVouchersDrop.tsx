import { useState } from 'react';
import { Ticket, Check, Copy, Clock } from 'lucide-react';
import { toast } from 'sonner';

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
    title: 'Voucher Sàn Sales Chain',
    description: 'Giảm 50.000đ cho đơn hàng đa gian hàng từ 300.000đ',
    minSpend: 'Đơn từ 300.000đ',
    discount: '50.000đ',
    badge: 'SÀN',
    expiry: 'Hết hạn lúc 23:59',
  },
  {
    id: 'v2',
    code: 'FREESHIPX',
    title: 'Miễn Phí Vận Chuyển',
    description: 'Trợ giá ship tối đa 30.000đ toàn sàn hôm nay',
    minSpend: 'Đơn từ 150.000đ',
    discount: 'Freeship',
    badge: 'SÀN',
    expiry: 'Còn 4 giờ',
  },
  {
    id: 'v3',
    code: 'LUAXINH15',
    title: 'Tiệm May Lụa An Nhiên',
    description: 'Giảm 15% tối đa 120.000đ cho bộ sưu tập đầm lụa mới',
    minSpend: 'Đơn từ 500.000đ',
    discount: '15%',
    badge: 'SHOP',
    shopName: 'Tiệm May Lụa An Nhiên',
    expiry: 'Hết hạn hôm nay',
  },
  {
    id: 'v4',
    code: 'DABOHON10',
    title: 'Đồ Da Thủ Công Hồn Xưa',
    description: 'Giảm 100.000đ trực tiếp khi mua giày hoặc túi da sáp',
    minSpend: 'Đơn từ 1.000.000đ',
    discount: '100.000đ',
    badge: 'SHOP',
    shopName: 'Đồ Da Thủ Công Hồn Xưa',
    expiry: 'Hết hạn lúc 23:59',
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
    toast.success(`Đã lưu mã [${voucher.code}] vào ví voucher`);
  };

  return (
    <div className="rounded-sm border border-line bg-white p-4 sm:p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5 pb-2.5 border-b border-line/40">
        <div className="flex items-center gap-2">
          <Ticket size={16} className="text-accent" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
            Voucher Hôm Nay · Lưu 1 Chạm
          </h3>
          <span className="rounded-xs bg-paper-emit border border-line px-1.5 py-0.2 text-[10px] font-semibold text-ink-soft">
            Áp dụng thanh toán
          </span>
        </div>

        <div className="flex items-center gap-1 text-[11px] text-ink-soft">
          <Clock size={12} />
          <span>Làm mới mỗi ngày lúc 00:00 & 12:00</span>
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
                  {v.badge}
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
                        <span>Đã lưu</span>
                      </>
                    ) : (
                      <>
                        <Copy size={11} />
                        <span>Lưu mã</span>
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
