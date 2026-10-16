import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { errorMessage } from '../../auth/AuthContext';
import { performanceControllerFunnel, performanceControllerPrograms } from '../../api/hooks';
import { formatVND } from '../../lib/format';

const TYPE_LABEL: Record<string, string> = { VOUCHER: 'Voucher', DISCOUNT: 'Giảm giá', FLASH_SALE: 'Flash sale', COMBO: 'Combo' };

/** GĐ7.8: phễu xem → giỏ → đặt → giao và hiệu quả từng chương trình. */
export function SellerPerformancePage() {
  const [days, setDays] = useState(30);
  const funnel = useQuery({ queryKey: ['/seller/performance/funnel', days], queryFn: () => performanceControllerFunnel({ days }).then((r) => r.data) });
  const programs = useQuery({ queryKey: ['/seller/performance/programs', days], queryFn: () => performanceControllerPrograms({ days }).then((r) => r.data) });
  const max = Math.max(1, ...(funnel.data?.steps.map((s) => s.value) ?? [1]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Hiệu quả bán hàng</h1>
          <p className="mt-1 text-sm text-ink-soft">Phễu chuyển đổi và kết quả của từng chương trình khuyến mãi, bài đăng.</p>
        </div>
        <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>7 ngày</option>
          <option value={30}>30 ngày</option>
          <option value={90}>90 ngày</option>
        </select>
      </div>

      <section className="rounded-xl bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex items-baseline justify-between">
          <h2 className="font-semibold text-ink">Phễu chuyển đổi</h2>
          {funnel.data && <span className="text-sm text-ink-soft">Toàn phễu: {funnel.data.overall === null ? '—' : `${funnel.data.overall}%`}</span>}
        </div>
        {funnel.isError && <p className="text-sm text-error">{errorMessage(funnel.error)}</p>}
        <div className="space-y-3">
          {funnel.data?.steps.map((s) => (
            <div key={s.key} className="grid grid-cols-[150px_1fr_110px] items-center gap-3 text-sm">
              <span className="text-ink">{s.label}</span>
              <div className="h-6 rounded bg-paper-emit">
                <div className="h-6 rounded bg-accent/80" style={{ width: `${Math.max(2, (s.value / max) * 100)}%` }} />
              </div>
              <span className="text-right">
                <span className="font-semibold text-ink">{s.value.toLocaleString('vi-VN')}</span>
                {s.rate !== null && <span className="ml-1 text-xs text-ink-soft">({s.rate}%)</span>}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-soft">
          Tỉ lệ trong ngoặc = so với bước ngay trước ("—" khi chưa so được, vd đơn đặt trước khi bắt đầu đếm thêm giỏ). Lượt xem và thêm giỏ đếm theo ngày; đơn tính theo ngày đặt, "giao thành công" gồm cả đơn sau đó trả hàng.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-ink">Theo chương trình</h2>
        <div className="overflow-x-auto rounded-xl bg-white shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-paper-emit text-left text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Chương trình</th>
                <th className="px-4 py-3 text-right font-medium">Đơn</th>
                <th className="px-4 py-3 text-right font-medium">Doanh thu</th>
                <th className="px-4 py-3 text-right font-medium">Tiền giảm</th>
                <th className="px-4 py-3 text-right font-medium">Khách mới / cũ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-emit">
              {programs.data?.programs.map((p) => (
                <tr key={p.promotionId}>
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{p.name}</div>
                    <div className="text-xs text-ink-soft">
                      <span className={clsx('mr-1 rounded px-1.5 py-0.5', p.type === 'FLASH_SALE' ? 'bg-red-50 text-red-700' : 'bg-paper-emit')}>{TYPE_LABEL[p.type]}</span>
                      {p.campaignName && `Chiến dịch: ${p.campaignName}`}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right text-ink">{p.orders}</td>
                  <td className="px-4 py-3 text-right text-ink">{formatVND(p.revenue)}</td>
                  <td className="px-4 py-3 text-right text-ink">{formatVND(p.discount)}</td>
                  <td className="px-4 py-3 text-right text-ink">
                    {p.newBuyers} / {p.returningBuyers}
                  </td>
                </tr>
              ))}
              {programs.data && !programs.data.programs.length && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-ink-soft">
                    Chưa có đơn nào áp chương trình trong kỳ (đơn đặt trước GĐ7 không có dữ liệu quy kết).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold text-ink">Đơn đến từ bài đăng</h2>
        <div className="overflow-x-auto rounded-xl bg-white shadow-[var(--shadow-card)]">
          <table className="w-full min-w-[420px] text-sm">
            <thead className="bg-paper-emit text-left text-ink-soft">
              <tr>
                <th className="px-4 py-3 font-medium">Bài đăng</th>
                <th className="px-4 py-3 text-right font-medium">Đơn</th>
                <th className="px-4 py-3 text-right font-medium">Doanh thu</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-emit">
              {programs.data?.posts.map((p) => (
                <tr key={p.postId}>
                  <td className="px-4 py-3 text-ink">Bài #{p.postId}</td>
                  <td className="px-4 py-3 text-right text-ink">{p.orders}</td>
                  <td className="px-4 py-3 text-right text-ink">{formatVND(p.revenue)}</td>
                </tr>
              ))}
              {programs.data && !programs.data.posts.length && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-ink-soft">
                    Chưa có đơn nào từ bài đăng trong kỳ.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
