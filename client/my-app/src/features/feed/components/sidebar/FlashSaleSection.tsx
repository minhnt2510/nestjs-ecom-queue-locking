import { useState, useEffect } from 'react';
import { Flame, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatVND } from '@/utils/format';
import { getArtisanProductById } from '@/features/feed/data/artisanProducts';
import { tr } from '@/lib/i18n';

interface FlashSaleItem {
  id: number;
  name: string;
  category: string;
  originalPrice: number;
  salePrice: number;
  discountPercent: number;
  image: string;
  soldCount: number;
  totalStock: number;
}

const FLASH_PRODUCT_IDS = [134, 137, 143, 147];

const FLASH_ITEMS: FlashSaleItem[] = FLASH_PRODUCT_IDS.map((id) => {
  const p = getArtisanProductById(id);
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    category: p.categoryName,
    originalPrice: p.virtualPrice,
    salePrice: p.basePrice,
    discountPercent: p.discountPercent,
    image: p.image,
    soldCount: Math.round(p.inStock * 0.4),
    totalStock: p.inStock,
  };
}).filter((item): item is FlashSaleItem => item !== null);

export function FlashSaleSection() {
  const [timeLeft, setTimeLeft] = useState({ hours: 4, minutes: 28, seconds: 45 });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: 59, seconds: 59 };
        if (prev.hours > 0) return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        return { hours: 0, minutes: 0, seconds: 0 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const pad = (n: number) => String(n).padStart(2, '0');

  if (FLASH_ITEMS.length === 0) return null;

  return (
    <div className="rounded-sm border border-line bg-white p-4 sm:p-5 shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-2.5 border-b border-line/40">
        <div className="flex items-center gap-2">
          <Flame size={16} className="text-accent" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
            {tr('feed.uu_dai_xuong_thu_cong_hom')}
          </h3>
          <span className="rounded-xs bg-accent-soft text-accent px-1.5 py-0.2 text-[10px] font-bold uppercase">
            {tr('feed.so_luong_gioi_han')}
          </span>
        </div>

        {/* Countdown timer */}
        <div className="flex items-center gap-1.5 text-xs font-semibold">
          <Clock size={12} className="text-accent" />
          <span className="text-ink-soft text-[11px]">{tr('feed.ket_thuc_sau')}</span>
          <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-mono text-white">
            {pad(timeLeft.hours)}
          </span>
          <span className="text-ink font-bold">:</span>
          <span className="rounded bg-ink px-1.5 py-0.5 text-[11px] font-mono text-white">
            {pad(timeLeft.minutes)}
          </span>
          <span className="text-ink font-bold">:</span>
          <span className="rounded bg-accent px-1.5 py-0.5 text-[11px] font-mono text-white">
            {pad(timeLeft.seconds)}
          </span>
        </div>
      </div>

      {/* Product grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {FLASH_ITEMS.map((item) => {
          const soldPercentage = Math.round((item.soldCount / item.totalStock) * 100);

          return (
            <Link
              key={item.id}
              to={`/products/${item.id}`}
              className="group flex flex-col justify-between overflow-hidden rounded-xs border border-line bg-paper-emit/20 p-2.5 transition-colors hover:border-line-strong hover:bg-white"
            >
              <div>
                {/* Image: Tỉ lệ 3:4 chuẩn thời trang boutique, object-top giữ trọn vẹn khuôn mặt & dáng áo váy */}
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xs bg-paper-emit">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-103"
                    loading="lazy"
                  />
                  <span className="absolute top-1.5 left-1.5 rounded-xs bg-accent px-1.5 py-0.2 text-[10px] font-bold text-white shadow-xs">
                    -{item.discountPercent}%
                  </span>
                </div>

                {/* Details */}
                <div className="mt-2">
                  <span className="text-[10px] font-semibold text-accent uppercase tracking-wider block">
                    {item.category}
                  </span>
                  <h4 className="line-clamp-2 mt-0.5 text-xs font-semibold leading-snug text-ink group-hover:text-accent transition-colors">
                    {item.name}
                  </h4>
                </div>
              </div>

              {/* Price & Progress: Đồng bộ 100% typography */}
              <div className="mt-2.5 pt-2 border-t border-line/40">
                <div className="flex items-baseline gap-1.5 flex-wrap">
                  <span className="tnum text-sm font-bold text-accent">
                    {formatVND(item.salePrice)}
                  </span>
                  <span className="tnum text-[11px] text-ink-soft line-through">
                    {formatVND(item.originalPrice)}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="mt-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
                    <div
                      className="h-full rounded-full bg-accent transition-all duration-300"
                      style={{ width: `${soldPercentage}%` }}
                    />
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-ink-soft">
                    <span>{tr('feed.da_dat')} {soldPercentage}%</span>
                    <span>{tr('feed.con')} {item.totalStock - item.soldCount} {tr('feed.tac_pham')}</span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
