import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface AuthHeroProps {
  title: string;
  lede: string;
  /** URL ảnh nền (tùy chọn) — nếu bỏ trống sẽ dùng gradient sang trọng mặc định. */
  image?: string;
  children: ReactNode;
}

/**
 * Auth pages: form nằm một phía (trái) trên nền toàn màn hình — sẵn sàng
 * cho ảnh background, panel glass trong suốt phủ lên ảnh.
 */
export function AuthHero({ title, lede, image, children }: AuthHeroProps) {
  return (
    <div className="relative min-h-svh overflow-hidden bg-[#171310]">
      {/* background layer — ảnh nếu có, ngược lại gradient luxury mặc định */}
      <div
        className="absolute inset-0"
        style={
          image
            ? {
                backgroundImage: `url(${image})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : undefined
        }
        aria-hidden
      >
        {!image && (
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                'radial-gradient(1100px 560px at 82% -8%, rgba(191,155,48,0.30), transparent 55%),' +
                'radial-gradient(900px 640px at 108% 92%, rgba(179,18,23,0.5), transparent 62%),' +
                'linear-gradient(155deg, #26201a 0%, #15110d 100%)',
            }}
          />
        )}
      </div>

      {/* overlay tối phía form để chữ đọc rõ trên ảnh */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-[#15110d]/90 via-[#15110d]/45 to-transparent"
        aria-hidden
      />

      {/* form panel — một phía bên trái */}
      <div className="relative z-10 mx-auto flex min-h-svh w-full max-w-7xl items-center px-4 py-16 lg:px-8">
        <div className="w-full max-w-md">
          <Link to="/" className="logo logo--light" aria-label="Vendaria — trang chủ">
            Vendaria<span className="period period--light" aria-hidden />
          </Link>

          <div className="glass mt-8 rounded-xl p-8 sm:p-10">
            <h1 className="page-title">{title}</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{lede}</p>
            <div className="mt-6">{children}</div>
          </div>

          <p className="mt-6 text-xs text-white/45">
            Khóa luận tốt nghiệp — NestJS · Prisma · React
          </p>
        </div>
      </div>

      {/* statement phía nền (trang trí, không tương tác) */}
      <div className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden w-1/2 items-end justify-end p-12 lg:flex">
        <p className="max-w-sm text-right font-display text-5xl leading-[1.05] text-white/35">
          Sàn công nghệ — tuyển chọn kỹ.
        </p>
      </div>
    </div>
  );
}
