import { Link } from 'react-router-dom';
import { AtSign, Camera, Globe, Play } from 'lucide-react';

const FOOTER_COLUMNS: Array<{
  title: string;
  links: Array<{ label: string; to?: string }>;
}> = [
  {
    title: 'Chăm sóc khách hàng',
    links: [
      { label: 'Quy chế hoạt động', to: '/chinh-sach/quy-che' },
      { label: 'Khám phá các gian hàng', to: '/shops' },
      { label: 'Đăng ký mở gian hàng', to: '/register-seller' },
      { label: 'Kênh người bán', to: '/seller' },
    ],
  },
  {
    title: 'Về sàn',
    links: [
      { label: 'Giới thiệu về Vendaria', to: '/chinh-sach/quy-che' },
      { label: 'Điều khoản sử dụng', to: '/chinh-sach/dieu-khoan' },
      { label: 'Chính sách bảo mật', to: '/chinh-sach/chinh-sach-bao-mat' },
    ],
  },
  {
    title: 'Thanh toán & vận chuyển',
    links: [
      { label: 'Các phương thức thanh toán', to: '/cart' },
      { label: 'Chính sách vận chuyển', to: '/chinh-sach/quy-che' },
      { label: 'Tra cứu đơn hàng', to: '/orders' },
    ],
  },
];

const SOCIALS = [
  { label: 'Website', icon: Globe },
  { label: 'Instagram', icon: Camera },
  { label: 'YouTube', icon: Play },
  { label: 'Liên hệ', icon: AtSign },
];

export function AppFooter() {
  return (
    <footer className="mt-10 bg-[var(--footer-bg)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {/* thương hiệu */}
        <div>
          <p className="logo logo--light">
            Vendaria
            <span className="period period--light" aria-hidden />
          </p>
          <p className="mt-3 text-xs leading-relaxed text-white/50">
            Nền tảng thương mại điện tử — khóa luận tốt nghiệp xây dựng trên
            NestJS, Prisma và React.
          </p>
          <div className="mt-4 flex items-center gap-2">
            {SOCIALS.map(({ label, icon: Icon }) => (
              <Link
                key={label}
                to="/"
                aria-label={label}
                className="grid h-8 w-8 place-items-center bg-white/10 text-white/70 transition-colors hover:bg-accent hover:text-white"
              >
                <Icon size={15} aria-hidden />
              </Link>
            ))}
          </div>
        </div>

        {FOOTER_COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-white">
              {col.title}
            </p>
            <ul className="flex flex-col gap-2">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to ?? '/'}
                    className="text-white/50 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-white/40">
          <span>© 2026 Vendaria — Khóa luận tốt nghiệp</span>
          <span>NestJS · Prisma · React</span>
        </div>
      </div>
    </footer>
  );
}
