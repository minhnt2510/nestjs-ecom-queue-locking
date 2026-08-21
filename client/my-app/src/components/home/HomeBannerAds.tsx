import { Link } from 'react-router-dom';

const ADS = [
  {
    id: 1,
    title: 'Flash Sale 12:00',
    subtitle: 'Giảm đến 90%',
    bg: 'from-accent to-accent-strong',
    emoji: '⚡',
    to: '/products?sortBy=price&order=asc',
  },
  {
    id: 2,
    title: 'Miễn Phí Vận Chuyển',
    subtitle: 'Đơn từ 0đ',
    bg: 'from-[#0f88ca] to-[#17a8eb]',
    emoji: '🚚',
    to: '/products',
  },
  {
    id: 3,
    title: 'Hàng Chính Hãng',
    subtitle: 'Bảo đảm 100%',
    bg: 'from-[#27ae60] to-[#2ecc71]',
    emoji: '✅',
    to: '/products',
  },
];

export function HomeBannerAds() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4">
      {ADS.map((ad) => (
        <Link
          key={ad.id}
          to={ad.to}
          className={`bg-gradient-to-r ${ad.bg} rounded-xl p-4 flex items-center gap-3 text-white hover:opacity-90 transition-opacity shadow-sm`}
        >
          <span className="text-3xl">{ad.emoji}</span>
          <div>
            <div className="font-bold text-sm">{ad.title}</div>
            <div className="text-white/80 text-xs">{ad.subtitle}</div>
          </div>
        </Link>
      ))}
    </div>
  );
}
