import { Link } from 'react-router-dom';
import { tr } from '@/lib/i18n';

const QUICK_LINKS = [
  { label: tr('info.san_mua_sam'), to: '/store' },
  { label: 'Flash Sale', to: '/events/flash-sale' },
  { label: tr('info.gio_hang'), to: '/cart' },
];

export function NotFoundPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-24 text-center">
      <p
        className="font-display text-[7rem] font-bold leading-none text-ink sm:text-[9rem]"
        aria-label="404"
      >
        4<span className="text-accent">0</span>4
      </p>

      <h1 className="mt-4 text-xl font-bold text-ink">
        {tr('info.trang_ban_tim_khong_ton_tai')}
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
        {tr('info.co_the_trang_da_bi_xoa')}
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn--primary">
          {tr('info.ve_trang_chu')}
        </Link>
        <Link to="/store" className="btn btn--ghost">
          {tr('info.xem_san_pham')}
        </Link>
      </div>

      <p className="mt-8 text-xs text-ink-soft">{tr('info.hoac_ghe_tham_nhanh')}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.label}
            to={link.to}
            className="border border-line-strong px-3.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-accent hover:text-accent"
          >
            {link.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
