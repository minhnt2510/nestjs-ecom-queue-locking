import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  Truck,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import clsx from 'clsx';

interface SlideFeature {
  icon: LucideIcon;
  text: string;
}

interface Slide {
  key: string;
  brandName: string;
  title: string;
  tagline: string;
  features: SlideFeature[];
  cta: string;
  to: string;
  priceLabel: string;
  price: string;
  bg: string;
  initial: string;
  image?: string;
}

const SLIDES: Slide[] = [
  {
    key: 'phone',
    brandName: 'sàn. Technology',
    title: 'iPhone 15 Pro Max',
    tagline: 'Trải nghiệm công nghệ đỉnh cao với chip A17 Pro',
    features: [
      { icon: ShieldCheck, text: 'Bảo hành chính hãng 24 tháng' },
      { icon: Truck, text: 'Giao hàng miễn phí toàn quốc' },
      { icon: RefreshCw, text: 'Đổi trả trong 7 ngày' },
    ],
    cta: 'MUA NGAY',
    to: '/products?keyword=iPhone',
    priceLabel: 'Chỉ từ',
    price: '28.990.000₫',
    bg: 'linear-gradient(135deg, #ece3f5 0%, #f0e6f6 35%, #d4e4f7 100%)',
    initial: 'iP',
    image: 'https://product.hstatic.net/1000329106/product/1694544959836_thumb_iphone_15_pr_fb0524a6371a41ceb3c5a5cc6a2dbe74_master.png',
  },
  {
    key: 'laptop',
    brandName: 'sàn. Computing',
    title: 'MacBook Air M3',
    tagline: 'Mỏng nhẹ, hiệu năng vượt trội cho mọi tác vụ',
    features: [
      { icon: ShieldCheck, text: 'AppleCare+ chính hãng' },
      { icon: Truck, text: 'Freeship đơn từ 0₫' },
      { icon: RefreshCw, text: 'Trả góp 0% lãi suất' },
    ],
    cta: 'MUA NGAY',
    to: '/products?keyword=MacBook',
    priceLabel: 'Chỉ từ',
    price: '27.490.000₫',
    bg: 'linear-gradient(135deg, #dceefb 0%, #e8f4fd 35%, #f0e6f6 100%)',
    initial: 'MB',
    image: 'https://gadgetshieldz.com/cdn/shop/files/macbook-pro-16-m3-pro-2023-total-body-coverage-matte.webp?v=1726292520&width=1080',
  },
  {
    key: 'audio',
    brandName: 'sàn. Audio',
    title: 'AirPods Pro 2',
    tagline: 'Chống ồn thông minh, âm thanh sống động',
    features: [
      { icon: ShieldCheck, text: 'Hàng chính hãng 100%' },
      { icon: Truck, text: 'Giao siêu tốc 2h' },
      { icon: RefreshCw, text: 'Bảo hành 12 tháng' },
    ],
    cta: 'MUA NGAY',
    to: '/products?keyword=AirPods',
    priceLabel: 'Chỉ từ',
    price: '5.990.000₫',
    bg: 'linear-gradient(135deg, #fef3e2 0%, #fdf0db 35%, #e8f5e9 100%)',
    initial: 'AP',
    image: 'https://cdsassets.apple.com/live/SZLF0YNV/images/sp/111851_sp880-airpods-Pro-2nd-gen.png',
  },
];

export function HeroBannerSlider() {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const id = setInterval(() => {
      setCurrent((c) => (c + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(id);
  }, [paused]);

  const go = (i: number) =>
    setCurrent((i + SLIDES.length) % SLIDES.length);

  return (
    <div
      className="relative h-full overflow-hidden bg-paper-emit"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Banner khuyến mãi"
    >
      {/* slides */}
      <div className="relative h-full">
        {SLIDES.map((slide, i) => (
          <div
            key={slide.key}
            className={clsx(
              'absolute inset-0 flex items-center transition-opacity duration-700',
              i === current ? 'opacity-100 z-10' : 'opacity-0 z-0',
            )}
            style={{ background: slide.bg }}
            aria-hidden={i !== current}
          >
            <div className="flex items-center justify-between w-full h-full px-6 lg:px-10">
              {/* text block */}
              <div className="max-w-md space-y-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                  {slide.brandName}
                </p>
                <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-ink leading-tight">
                  {slide.title}
                </h2>
                <p className="text-xs sm:text-sm text-ink-soft leading-relaxed">
                  {slide.tagline}
                </p>

                <div className="space-y-1.5 pt-1">
                  {slide.features.map((feat, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 text-[11px] text-ink-soft"
                    >
                      <feat.icon
                        size={13}
                        className="text-accent shrink-0"
                        aria-hidden
                      />
                      <span>{feat.text}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-4 pt-2">
                  <Link
                    to={slide.to}
                    className="inline-flex items-center gap-2 rounded-sm bg-accent px-5 py-2.5 text-xs font-bold text-white hover:bg-accent-strong transition-colors"
                  >
                    {slide.cta}{' '}
                    <ArrowRight size={14} aria-hidden />
                  </Link>
                  <div>
                    <span className="block text-[10px] text-ink-soft uppercase tracking-wider">
                      {slide.priceLabel}
                    </span>
                    <span className="block text-lg font-bold text-accent tnum">
                      {slide.price}
                    </span>
                  </div>
                </div>
              </div>

              {/* product visual */}
              <div className="hidden md:flex items-center justify-center w-60 lg:w-80 h-60 lg:h-80 shrink-0">
                {slide.image ? (
                  <img
                    src={slide.image}
                    alt={slide.title}
                    className="max-w-full max-h-full object-contain drop-shadow-2xl hover:scale-105 transition-transform duration-500"
                    loading="eager"
                  />
                ) : (
                  <div className="w-48 lg:w-60 h-48 lg:h-60 rounded-full bg-white/50 grid place-items-center shadow-inner">
                    <span className="text-5xl lg:text-6xl text-ink-soft/15 font-display font-bold select-none">
                      {slide.initial}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* navigation arrows */}
      <button
        type="button"
        onClick={() => go(current - 1)}
        className="absolute left-2.5 top-1/2 z-20 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-ink shadow-md hover:bg-white transition-colors"
        aria-label="Banner trước"
      >
        <ChevronLeft size={16} aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => go(current + 1)}
        className="absolute right-2.5 top-1/2 z-20 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-white/80 text-ink shadow-md hover:bg-white transition-colors"
        aria-label="Banner sau"
      >
        <ChevronRight size={16} aria-hidden />
      </button>

      {/* dots indicator */}
      <div className="absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 gap-2">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.key}
            type="button"
            onClick={() => go(i)}
            className={clsx(
              'h-[6px] rounded-full transition-all',
              i === current
                ? 'w-6 bg-accent'
                : 'w-[6px] bg-ink/20 hover:bg-ink/40',
            )}
            aria-label={`Banner ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}
