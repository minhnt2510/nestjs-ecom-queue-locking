import { Link } from 'react-router-dom';
import {
  Laptop,
  Headphones,
  Smartphone,
  type LucideIcon,
} from 'lucide-react';

interface PromoBanner {
  id: number;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  to: string;
}

const BANNERS: PromoBanner[] = [
  {
    id: 1,
    title: 'Laptop Chính Hãng',
    subtitle: 'Giảm đến 20%',
    icon: Laptop,
    to: '/products?keyword=laptop',
  },
  {
    id: 2,
    title: 'Phụ Kiện Âm Thanh',
    subtitle: 'Ưu đãi đặc biệt',
    icon: Headphones,
    to: '/products?keyword=tai+nghe',
  },
  {
    id: 3,
    title: 'Điện Thoại Mới',
    subtitle: 'Giá tốt mỗi ngày',
    icon: Smartphone,
    to: '/products?keyword=điện+thoại',
  },
];

export function PromoBannerGrid() {
  return (
    <section aria-label="Khuyến mãi nổi bật">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {BANNERS.map(({ id, title, subtitle, icon: Icon, to }) => (
          <Link
            key={id}
            to={to}
            className="bg-paper-emit border border-line/50 rounded-lg p-5 flex items-center justify-between group hover:shadow-md hover:border-line-strong transition-all duration-200"
          >
            <div>
              <h3 className="text-sm font-bold text-ink">{title}</h3>
              <p className="text-xs text-ink-soft mt-1">{subtitle}</p>
              <span className="inline-block mt-2.5 text-[11px] font-semibold text-accent">
                Xem ngay →
              </span>
            </div>
            <div className="w-16 h-16 rounded-full bg-white grid place-items-center text-ink-soft shrink-0 group-hover:scale-105 transition-transform">
              <Icon size={28} aria-hidden />
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
