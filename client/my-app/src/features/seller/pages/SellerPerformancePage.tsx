import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { performanceControllerPrograms } from '../../../api/hooks';
import { formatVND } from '../../../shared/lib/format';

const TYPE_LABEL: Record<string, string> = { VOUCHER: 'Voucher', DISCOUNT: 'Giảm giá', FLASH_SALE: 'Flash sale', COMBO: 'Combo' };

/** GĐ7.8: hiệu quả từng chương trình khuyến mãi. */
export function SellerPerformancePage() {
  const [days, setDays] = useState(30);
  const programs = useQuery({ queryKey: ['/seller/performance/programs', days], queryFn: () => performanceControllerPrograms({ days }).then((r) => r.data) });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-ink">Hiệu quả bán hàng</h1>
          <p className="mt-1 text-sm text-ink-soft">Kết quả của từng chương trình khuyến mãi.</p>
        </div>
        <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
          <option value={7}>7 ngày</option>
          <option value={30}>30 ngày</option>
          <option value={90}>90 ngày</option>
        </select>
      </div>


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
