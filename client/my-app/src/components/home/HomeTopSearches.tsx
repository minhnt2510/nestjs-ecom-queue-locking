import { Link } from 'react-router-dom';
import { ArrowRight, TrendingUp } from 'lucide-react';

const TOP_SEARCHES = [
  { id: 1, name: 'Balo Da Nam Nữ', sold: '4k+ / tháng' },
  { id: 2, name: 'Nước Tẩy Trang', sold: '177k+ / tháng' },
  { id: 3, name: 'Balo Laptop', sold: '12k+ / tháng' },
  { id: 4, name: 'Khoai Lang Sấy', sold: '7k+ / tháng' },
  { id: 5, name: 'Giấy Vệ Sinh', sold: '171k+ / tháng' },
  { id: 6, name: 'Hộp Đựng Bàn Chải', sold: '8k+ / tháng' },
  { id: 7, name: 'Máy Tính Bàn', sold: '902 / tháng' },
  { id: 8, name: 'Balo Chống Sốc', sold: '6k+ / tháng' },
  { id: 9, name: 'Mi Giả 3D', sold: '148k+ / tháng' },
  { id: 10, name: 'Set Bộ Đồ Nữ', sold: '15k+ / tháng' },
];

const RANK_COLORS = ['text-[#ee4d2d]', 'text-[#ee4d2d]', 'text-[#ee4d2d]', 'text-ink', 'text-ink'];

export function HomeTopSearches() {
  return (
    <section className="mt-4 bg-white rounded-xl shadow-sm border border-line/50 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-line/60">
        <div className="flex items-center gap-2 font-semibold text-sm text-ink uppercase tracking-wide">
          <TrendingUp size={18} className="text-[#ee4d2d]" />
          Tìm Kiếm Hàng Đầu
        </div>
        <Link
          to="/products"
          className="flex items-center gap-1 text-xs text-[#ee4d2d] hover:opacity-80 font-medium"
        >
          Xem tất cả <ArrowRight size={13} />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 divide-y divide-x-0 sm:divide-x divide-line/40">
        {TOP_SEARCHES.map((item, idx) => (
          <Link
            key={item.id}
            to={`/products?keyword=${encodeURIComponent(item.name)}`}
            className="flex items-center gap-3 px-4 py-3 hover:bg-orange-50 transition-colors"
          >
            <span
              className={`text-base font-extrabold w-5 text-center shrink-0 ${
                RANK_COLORS[Math.min(idx, RANK_COLORS.length - 1)]
              }`}
            >
              {idx + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink font-medium truncate">{item.name}</p>
              <p className="text-xs text-ink-soft">Bán {item.sold}</p>
            </div>
            <span className="text-xs text-[#ee4d2d] font-semibold shrink-0">HOT</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
