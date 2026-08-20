import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col items-center px-4 py-24 text-center">
      <span className="grid h-20 w-20 place-items-center rounded-full bg-accent-soft text-accent">
        <Compass size={36} aria-hidden />
      </span>
      <p className="mt-6 font-display text-6xl font-bold text-ink">404</p>
      <h1 className="mt-2 text-xl font-bold text-ink">
        Trang bạn tìm không tồn tại
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
        Có thể trang đã bị xóa hoặc đường dẫn không chính xác. Quay về trang
        chủ để tiếp tục mua sắm.
      </p>
      <div className="mt-8 flex gap-3">
        <Link to="/" className="btn btn--primary">
          Về trang chủ
        </Link>
        <Link to="/products" className="btn btn--ghost">
          Xem sản phẩm
        </Link>
      </div>
    </div>
  );
}
