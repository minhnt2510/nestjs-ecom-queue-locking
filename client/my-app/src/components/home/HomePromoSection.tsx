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
    <section
      className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-4"
      aria-label="Khuyến mãi"
    >
      {PROMOS.map(({ icon: Icon, title, subtitle, to }) => (
        <Link
          key={title}
          to={to}
          className="group flex items-center gap-3 rounded-xl border border-line/60 bg-white p-3.5 shadow-[var(--shadow-card)] transition-colors hover:border-accent/30 sm:p-4"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent transition-colors group-hover:bg-accent group-hover:text-white">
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
    </section>
  );
}
