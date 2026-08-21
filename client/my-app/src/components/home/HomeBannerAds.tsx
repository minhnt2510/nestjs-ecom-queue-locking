import { Link } from 'react-router-dom';
import { BadgeCheck, Truck, Zap, type LucideIcon } from 'lucide-react';

const ADS: Array<{
  id: number;
  title: string;
  subtitle: string;
  icon: LucideIcon;
  to: string;
}> = [
  {
    id: 1,
    title: 'Flash Sale 12:00',
    subtitle: 'Giảm đến 90%',
    icon: Zap,
    to: '/products?sortBy=price&order=asc',
  },
  {
    id: 2,
    title: 'Miễn Phí Vận Chuyển',
    subtitle: 'Đơn từ 0đ',
    icon: Truck,
    to: '/products',
  },
  {
    id: 3,
    title: 'Hàng Chính Hãng',
    subtitle: 'Bảo đảm 100%',
    icon: BadgeCheck,
    to: '/products',
  },
];

export function HomeBannerAds() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
      {ADS.map(({ id, title, subtitle, icon: Icon, to }) => (
        <Link
          key={id}
          to={to}
          className="flex items-center gap-3 bg-white border border-line/60 p-4 hover:border-accent/40 transition-colors"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center bg-accent-soft text-accent">
            <Icon size={19} aria-hidden />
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
  );
}
