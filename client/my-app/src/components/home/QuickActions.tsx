import { Link } from 'react-router-dom';
import {
  BadgePercent,
  CreditCard,
  Crown,
  Globe,
  Radio,
  Tag,
  Ticket,
  Truck,
  Video,
  Zap,
  type LucideIcon,
} from 'lucide-react';

const ACTIONS: Array<{ id: number; name: string; icon: LucideIcon; to: string }> = [
  { id: 1, name: 'Voucher Giảm Giá', icon: Ticket, to: '/events/voucher' },
  { id: 2, name: 'Miễn Phí Ship', icon: Truck, to: '/events/freeship' },
  { id: 3, name: 'Mã Giảm Giá', icon: BadgePercent, to: '/events/coupon' },
  { id: 4, name: 'Hàng Outlet', icon: Tag, to: '/events/outlet' },
  { id: 5, name: 'Nạp Thẻ', icon: CreditCard, to: '/events/topup' },
  { id: 6, name: 'Deal 1K', icon: Zap, to: '/events/deal-1k' },
  { id: 7, name: 'Shop Video', icon: Video, to: '/events/video' },
  { id: 8, name: 'Shop Live', icon: Radio, to: '/events/live' },
  { id: 9, name: 'Hàng Quốc Tế', icon: Globe, to: '/events/international' },
  { id: 10, name: 'Khách Thân Thiết', icon: Crown, to: '/events/loyalty' },
];

export function QuickActions() {
  return (
    <div className="bg-white border border-line/50 p-4">
      <div className="grid grid-cols-5 md:grid-cols-10 gap-y-4 gap-x-2">
        {ACTIONS.map(({ id, name, icon: Icon, to }) => (
          <Link
            key={id}
            to={to}
            className="flex flex-col items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <span className="grid h-11 w-11 place-items-center bg-accent-soft text-accent">
              <Icon size={20} aria-hidden />
            </span>
            <span className="text-[11px] text-center leading-tight text-ink-soft font-medium">
              {name}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
