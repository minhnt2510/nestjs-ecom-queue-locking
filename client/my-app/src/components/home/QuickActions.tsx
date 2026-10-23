import { Link } from 'react-router-dom';
import {
  BadgePercent,
  Gift,
  PiggyBank,
  Tag,
  Ticket,
  Truck,
  Zap,
  Flame,
  type LucideIcon,
} from 'lucide-react';

/** Lối tắt tới các trang sự kiện đọc chiến dịch sàn đang chạy (mỗi trang ứng với một slug chiến dịch). */
const ACTIONS: Array<{ id: number; name: string; icon: LucideIcon; to: string }> = [
  { id: 1, name: 'Voucher Giảm Giá', icon: Ticket, to: '/events/voucher' },
  { id: 2, name: 'Miễn Phí Ship', icon: Truck, to: '/events/freeship' },
  { id: 3, name: 'Mã Giảm Giá', icon: BadgePercent, to: '/events/coupon' },
  { id: 4, name: 'Flash Sale', icon: Flame, to: '/events/flash-sale' },
  { id: 5, name: 'Hàng Outlet', icon: Tag, to: '/events/outlet' },
  { id: 6, name: 'Deal 1K', icon: Zap, to: '/events/deal-1k' },
  { id: 7, name: 'Mua 1 Tặng 1', icon: Gift, to: '/events/bogo' },
  { id: 8, name: 'Phí 0đ', icon: PiggyBank, to: '/events/zero-fee' },
];

export function QuickActions() {
  return (
    <div className="bg-white border border-line/50 p-4">
      <div className="grid grid-cols-4 md:grid-cols-8 gap-y-4 gap-x-2">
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
