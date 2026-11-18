import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Zap, ChevronRight, ArrowRight } from 'lucide-react';
import type { ProductControllerFindAll200DataItem } from '@/api/hooks';
import { ProductCard } from '@/features/catalog/components/product/ProductCard';

/* ── countdown hook ── */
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
    const id = setInterval(() => setTime(getTimeLeft), 1_000);
    return () => clearInterval(id);
  });
  return time;
}

/* ── time box ── */
function TimeBox({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <span className="bg-white text-ink text-lg font-bold w-11 h-11 flex items-center justify-center rounded-md tabular-nums shadow-sm">
        {String(value).padStart(2, '0')}
      </span>
      <span className="text-[9px] text-white/60 mt-1 uppercase tracking-wider">
        {label}
      </span>
    </div>
  );
}

/* ── main component ── */
export function FlashSaleSection({
  products,
  isPending,
}: {
  products: ProductControllerFindAll200DataItem[];
  isPending: boolean;
}) {
  const time = useCountdown(21); // countdown tới 21:00
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollRight = () => {
    scrollRef.current?.scrollBy({ left: 220, behavior: 'smooth' });
  };

  return (
    <section className="overflow-hidden" aria-label="Flash Sale">
      <div className="flex flex-col md:flex-row">
        {/* ── left panel: info ── */}
        <div
          className="md:w-52 lg:w-60 shrink-0 flex flex-col items-center justify-center gap-4 p-5 text-center"
          style={{
            background:
              'linear-gradient(135deg, var(--accent) 0%, var(--accent-strong) 100%)',
          }}
        >
          <div className="flex items-center gap-2">
            <Zap
              size={24}
              className="text-gold fill-gold"
              aria-hidden
            />
            <span className="text-xl font-extrabold text-white uppercase tracking-wider">
              Flash Sale
            </span>
          </div>

          <p className="text-[11px] text-white/60 leading-relaxed">
            Ưu đãi chớp nhoáng
            <br />
            Giá tốt mỗi ngày
          </p>

          <div className="flex items-center gap-1.5">
            <TimeBox value={time.h} label="Giờ" />
            <span className="text-white font-bold text-lg mb-4">:</span>
            <TimeBox value={time.m} label="Phút" />
            <span className="text-white font-bold text-lg mb-4">:</span>
            <TimeBox value={time.s} label="Giây" />
          </div>

          <Link
            to="/events/flash-sale"
            className="flex items-center gap-2 border border-white/50 text-white text-[11px] font-bold uppercase tracking-wider px-4 py-2 rounded-sm hover:bg-white/10 transition-colors"
          >
            Xem tất cả <ArrowRight size={13} aria-hidden />
          </Link>
        </div>

        {/* ── right panel: product cards ── */}
        <div className="flex-1 bg-white border border-line/50 border-l-0 relative min-w-0">
          {isPending ? (
            <div className="flex gap-3 p-4 overflow-hidden">
              {Array.from({ length: 5 }, (_, i) => (
                <div
                  key={i}
                  className="animate-pulse flex-shrink-0 w-[190px]"
                >
                  <div className="aspect-square rounded-md bg-paper-emit" />
                  <div className="mt-2 h-3 w-4/5 rounded bg-paper-emit" />
                  <div className="mt-1.5 h-4 w-1/2 rounded bg-paper-emit" />
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-ink-soft">
              Chưa có sản phẩm flash sale.
            </p>
          ) : (
            <>
              <div
                ref={scrollRef}
                className="flex gap-2 overflow-x-auto no-scrollbar p-3"
              >
                {products.map((p) => (
                  <div
                    key={p.id}
                    className="snap-start shrink-0 w-[190px]"
                  >
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={scrollRight}
                className="absolute right-2 top-1/2 -translate-y-1/2 z-10 grid h-10 w-10 place-items-center rounded-full bg-white shadow-lg border border-line hover:border-accent text-ink-soft hover:text-accent transition-colors"
                aria-label="Xem thêm sản phẩm"
              >
                <ChevronRight size={20} aria-hidden />
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
