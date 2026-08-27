import { useSearchParams, Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useShopsControllerSearchShops } from '../api/hooks';

export function ShopsPage() {
  const [searchParams] = useSearchParams();
  const keyword = searchParams.get('keyword') || '';

  const { data: shops = [], isLoading } = useShopsControllerSearchShops(
    { keyword },
    { query: { select: (res: any) => res.data, enabled: !!keyword } }
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-2xl font-semibold text-ink mb-6">
        Kết quả tìm kiếm shop cho "{keyword}"
      </h1>
      
      {isLoading ? (
        <div className="text-ink-soft">Đang tải...</div>
      ) : shops.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center text-ink-soft shadow-sm">
          Không tìm thấy shop nào phù hợp với từ khóa này.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shops.map((shop: any) => (
            <Link
              key={shop.id}
              to={`/products?sellerId=${shop.id}`}
              className="flex items-center gap-4 rounded-xl bg-white p-4 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-paper-emit text-ink-soft">
                <Store size={24} />
              </div>
              <div>
                <h3 className="font-medium text-ink">{shop.shopName}</h3>
                <p className="text-sm text-ink-soft">Xem sản phẩm</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
