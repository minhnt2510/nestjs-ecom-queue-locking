import { Link } from 'react-router-dom';
import { ArrowRight, Zap } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProductCard } from '../ProductCard';
import type { ProductControllerFindAll200DataItem } from '../../api/hooks';

function useCountdown(targetHour: number) {
  const getTimeLeft = () => {
    const now = new Date();
    const target = new Date(now);
    target.setHours(targetHour, 0, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 1);
    const diff = Math.max(0, target.getTime() - now.getTime());
    return {
      h: Math.floor(diff / 3_600_000),
      m: Math.floor((diff % 3_600_000) / 60_000),
      s: Math.floor((diff % 60_000) / 1_000),
    };
  };

  const [time, setTime] = useState(getTimeLeft);
  useEffect(() => {
    const id = setInterval(() => setTime(getTimeLeft()), 1_000);
    return () => clearInterval(id);
  });
  return time;
}

function TimeBox({ value }: { value: number }) {
  return (
    <span className="bg-ink text-white text-xs font-bold w-7 h-7 flex items-center justify-center rounded-sm tabular-nums">
      {String(value).padStart(2, '0')}
    </span>
  );
}

export function HomeFlashSale({
  products,
  isPending,
}: {
  products: ProductControllerFindAll200DataItem[];
  isPending: boolean;
}) {
  const time = useCountdown(21); // countdown đến 21:00

  return (
    <section className="mt-4 bg-white rounded-xl shadow-sm border border-line/50 overflow-hidden">
      {/* header */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#ee4d2d]">
        <div className="flex items-center gap-2 text-white">
          <Zap size={18} fill="currentColor" />
          <span className="text-sm font-extrabold uppercase tracking-wider">Flash Sale</span>
        </div>
        <div className="flex items-center gap-1.5">
          <TimeBox value={time.h} />
          <span className="text-white font-bold text-sm">:</span>
          <TimeBox value={time.m} />
          <span className="text-white font-bold text-sm">:</span>
          <TimeBox value={time.s} />
        </div>
        <Link
          to="/products?sortBy=price&order=asc"
          className="flex items-center gap-1 text-xs text-white/90 hover:text-white font-semibold"
        >
          Xem tất cả <ArrowRight size={13} />
        </Link>
      </div>

      {/* products */}
      <div className="flex overflow-x-auto snap-x gap-2 p-3">
        {isPending
          ? Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="snap-start shrink-0 w-36 animate-pulse">
                <div className="aspect-square rounded-md bg-paper-emit" />
                <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
                <div className="mt-1.5 h-4 w-1/2 rounded bg-paper-emit" />
              </div>
            ))
          : products.map((p) => (
              <div key={p.id} className="snap-start shrink-0 w-36">
                <ProductCard product={p} />
              </div>
            ))}
      </div>
    </section>
  );
}
