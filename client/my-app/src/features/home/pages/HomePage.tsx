import { Navigate, useSearchParams } from 'react-router-dom';
import { FeedPage } from '@/features/feed/pages/FeedPage';

/**
 * Trang chủ: Bảng Tin của các thương hiệu.
 * Link cũ /?tab=store và /?tab=explore chuyển sang Sàn Mua Sắm (/store) và Gian Hàng (/shops).
 */
export function HomePage() {
  const [searchParams] = useSearchParams();
  const tab = searchParams.get('tab');
  if (tab === 'store') return <Navigate to="/store" replace />;
  if (tab === 'explore') return <Navigate to="/shops" replace />;
  return (
    <div className="min-h-screen bg-body-bg">
      <FeedPage />
    </div>
  );
}
