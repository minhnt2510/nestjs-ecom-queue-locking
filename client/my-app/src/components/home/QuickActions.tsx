import { Link } from 'react-router-dom';

const ACTIONS = [
  { id: 1, name: 'Voucher Giảm Giá', emoji: '🏷️', to: '/products' },
  { id: 2, name: 'Miễn Phí Ship', emoji: '🚚', to: '/products' },
  { id: 3, name: 'Mã Giảm Giá', emoji: '🎟️', to: '/products' },
  { id: 4, name: 'Hàng Outlet', emoji: '🔥', to: '/products' },
  { id: 5, name: 'Nạp Thẻ', emoji: '💳', to: '/products' },
  { id: 6, name: 'Deal 1K', emoji: '⚡', to: '/products' },
  { id: 7, name: 'Shop Video', emoji: '▶️', to: '/products' },
  { id: 8, name: 'Shop Live', emoji: '📡', to: '/products' },
  { id: 9, name: 'Hàng Quốc Tế', emoji: '🌏', to: '/products' },
  { id: 10, name: 'Khách Thân Thiết', emoji: '⭐', to: '/products' },
];

export function QuickActions() {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-line/50 p-4">
      <div className="grid grid-cols-5 md:grid-cols-10 gap-y-4 gap-x-2">
        {ACTIONS.map((action) => (
          <Link
            key={action.id}
            to={action.to}
            className="flex flex-col items-center gap-2 hover:-translate-y-0.5 transition-transform"
          >
            <div className="w-12 h-12 rounded-full bg-accent-soft flex items-center justify-center text-2xl">
              {action.emoji}
            </div>
            <span className="text-[11px] text-center leading-tight text-ink-soft font-medium">
              {action.name}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
