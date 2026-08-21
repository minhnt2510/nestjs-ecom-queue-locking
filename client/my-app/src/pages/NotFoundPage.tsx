import { Link } from 'react-router-dom';

const QUICK_LINKS = [
  { label: 'Sản phẩm nổi bật', to: '/products' },
  { label: 'Flash Sale', to: '/products?sortBy=price&order=asc' },
  { label: 'Giỏ hàng', to: '/cart' },
];

export function NotFoundPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-24 text-center">
      <p
        className="font-display text-[7rem] font-bold leading-none sm:text-[9rem]"
        aria-label="404"
      >
        <span className="bg-gradient-to-b from-accent to-accent-strong bg-clip-text text-transparent">
          4
        </span>
        <span className="text-gold">0</span>
        <span className="bg-gradient-to-b from-accent to-accent-strong bg-clip-text text-transparent">
          4
        </span>
      </p>

      <h1 className="mt-4 text-xl font-bold text-ink">
        Trang bạn tìm không tồn tại
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
        Có thể trang đã bị xóa hoặc đường dẫn không chính xác. Quay về trang
        chủ để tiếp tục mua sắm.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link to="/" className="btn btn--primary">
          Về trang chủ
        </Link>
        <Link to="/products" className="btn btn--ghost">
          Xem sản phẩm
        </Link>
      </div>

      <p className="mt-8 text-xs text-ink-soft">Hoặc ghé thăm nhanh:</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.label}
            to={link.to}
            className="rounded-full border border-line-strong px-3.5 py-1.5 text-xs font-medium text-ink-soft transition-colors hover:border-accent hover:text-accent"
          >
            {link.label}
          </Link>
        ))}
      </div>
    </div>
  );
}
