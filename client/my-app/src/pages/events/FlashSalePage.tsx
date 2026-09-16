import { Link } from "react-router-dom";
import { Zap, Clock, TrendingUp } from "lucide-react";
import { useProductControllerFindAll } from "../../api/hooks";
import { formatVND, imageUrl } from "../../lib/format";

const firstSkuImage = (skus: unknown) =>
  Array.isArray(skus)
    ? ((skus[0] as { images?: string[] } | undefined)?.images?.[0] ?? '')
    : '';

export function FlashSalePage() {
  const { data, isLoading } = useProductControllerFindAll({
    isFlashSale: true,
    page: 1,
    limit: 24,
  });

  const products = data?.data.data ?? [];

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      {/* Banner / Header */}
      <div className="bg-gradient-to-r from-red-600 to-orange-500 text-white">
        <div className="max-w-7xl mx-auto px-4 py-12 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-3 mb-4">
            <Zap className="w-10 h-10 fill-yellow-400 text-yellow-400 animate-pulse" />
            <h1 className="text-4xl font-extrabold tracking-tight uppercase italic">Flash Sale</h1>
          </div>
          <p className="text-lg opacity-90 mb-6 max-w-2xl">
            Săn deal chớp nhoáng mỗi ngày. Giá hủy diệt chỉ có trong khung giờ vàng. Đừng bỏ lỡ!
          </p>
          <div className="flex items-center gap-4 bg-white/20 backdrop-blur-sm px-6 py-3 rounded-full font-mono text-xl font-bold border border-white/30 shadow-lg">
            <Clock className="w-6 h-6" />
            <span>Kết thúc sau: </span>
            <span className="text-yellow-300">02 : 45 : 19</span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 mt-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center gap-2 text-ink">
            <TrendingUp className="text-accent" />
            Đang diễn ra
          </h2>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="animate-pulse bg-white p-4 rounded-xl shadow-sm space-y-4">
                <div className="bg-gray-200 aspect-square rounded-lg w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-6 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : products.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {products.map((product) => (
              <Link
                to={`/products/${product.id}`}
                key={product.id}
                className="group flex flex-col bg-white rounded-xl shadow-sm hover:shadow-md transition-all border border-transparent hover:border-accent overflow-hidden"
              >
                <div className="relative aspect-square">
                  <img
                    src={imageUrl(firstSkuImage(product.skus))}
                    alt={product.translations?.[0]?.name || product.id.toString()}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute top-0 left-0 bg-red-500 text-white text-xs font-bold px-2 py-1 rounded-br-lg z-10 flex items-center gap-1 shadow-sm">
                    <Zap size={12} className="fill-current" />
                    HOT
                  </div>
                </div>
                <div className="p-3 flex flex-col flex-1">
                  <h3 className="text-sm font-medium text-ink line-clamp-2 mb-2 group-hover:text-accent transition-colors">
                    {product.translations?.[0]?.name}
                  </h3>
                  <div className="mt-auto">
                    <div className="flex items-end gap-1.5 mb-1">
                      <span className="text-lg font-bold text-red-500">
                        {formatVND(product.basePrice * 0.8)} {/* Giả lập giảm 20% trên UI */}
                      </span>
                    </div>
                    <div className="text-xs text-ink-soft line-through mb-2">
                      {formatVND(product.basePrice)}
                    </div>
                    <div className="w-full bg-red-100 rounded-full h-4 relative overflow-hidden flex items-center justify-center">
                      <div className="absolute top-0 left-0 h-full bg-gradient-to-r from-red-500 to-orange-400" style={{ width: "85%" }}></div>
                      <span className="relative z-10 text-[10px] font-bold text-white uppercase tracking-wider drop-shadow-md">
                        Đã bán 85%
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white rounded-xl shadow-sm border border-line">
            <Zap className="w-16 h-16 text-ink-soft mx-auto mb-4 opacity-50" />
            <h3 className="text-xl font-bold text-ink mb-2">Chưa có sản phẩm Flash Sale</h3>
            <p className="text-ink-soft">Hãy quay lại vào khung giờ tiếp theo nhé!</p>
          </div>
        )}
      </div>
    </div>
  );
}

