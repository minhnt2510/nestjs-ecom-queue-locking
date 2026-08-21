import { Link } from 'react-router-dom';
import { Gift, PackageOpen, RotateCcw, Truck } from 'lucide-react';

const PROMOS = [
  {
    icon: Truck,
    title: 'Freeship mọi đơn',
    subtitle: 'Miễn phí vận chuyển toàn quốc',
    to: '/products',
  },
  {
    icon: Gift,
    title: 'Mua 1 tặng 1',
    subtitle: 'Ưu đãi chọn lọc mỗi tuần',
    to: '/products?sortBy=price&order=asc',
  },
  {
    icon: RotateCcw,
    title: 'Đổi trả trong 7 ngày',
    subtitle: 'Hoàn tiền 100% nếu không hài lòng',
    to: '/products',
  },
  {
    icon: PackageOpen,
    title: 'Hàng chính hãng',
    subtitle: 'Cam kết 100% từ thương hiệu',
    to: '/products',
  },
];

export function HomePromoSection() {
  return (
    <section className="mt-4 bg-white border border-line/50" aria-label="Khuyến mãi">
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-line/50">
        {PROMOS.map(({ icon: Icon, title, subtitle, to }) => (
          <Link
            key={title}
            to={to}
            className="group flex items-center gap-3 p-3.5 transition-colors hover:bg-accent-soft/60 sm:p-4"
          >
          <span className="grid h-10 w-10 shrink-0 place-items-center bg-accent-soft text-accent">
            <Icon size={20} aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-ink">
              {title}
            </span>
            <span className="block truncate text-xs text-ink-soft">
              {subtitle}
            </span>
          </span>
        </Link>
        ))}
      </div>
    </section>
  );
}
