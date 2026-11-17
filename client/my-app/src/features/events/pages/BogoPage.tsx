import { Link } from "react-router-dom";
import { Gift, Sparkles, ArrowRight } from "lucide-react";
import { useProductControllerFindAll } from "../../../api/hooks";
import { formatVND, imageUrl } from "../../../shared/lib/format";
import { CampaignEventBlock } from "../components/CampaignEvent";

const firstSkuImage = (skus: unknown) =>
  Array.isArray(skus)
    ? ((skus[0] as { images?: string[] } | undefined)?.images?.[0] ?? '')
    : '';

export function BogoPage() {
  const { data, isLoading } = useProductControllerFindAll({
    limit: 8,
  });

  const products = data?.data.data ?? [];

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <div className="bg-gradient-to-r from-pink-500 to-rose-500 text-white">
        <div className="max-w-6xl mx-auto px-4 py-16 flex flex-col md:flex-row items-center justify-between">
          <div className="md:w-1/2 text-center md:text-left mb-8 md:mb-0">
            <div className="inline-flex items-center gap-2 bg-white/20 backdrop-blur-sm px-4 py-1.5 rounded-full text-sm font-semibold uppercase tracking-wider mb-6">
              <Sparkles size={16} />
              Ưu đãi đặc biệt
            </div>
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4 drop-shadow-md">
              MUA 1 TẶNG 1
            </h1>
            <p className="text-xl md:text-2xl font-medium opacity-90 max-w-md drop-shadow-sm mb-8">
              Deal chồng deal, quà chồng quà. Săn ngay kẻo lỡ!
            </p>
            <button className="bg-white text-rose-500 font-bold px-8 py-3 rounded-full shadow-lg hover:bg-gray-100 transition-colors transform hover:scale-105 duration-200">
              Khám phá ngay
            </button>
          </div>
          <div className="md:w-1/2 flex justify-center relative">
            <Gift className="w-64 h-64 text-white opacity-90 drop-shadow-2xl animate-bounce" style={{animationDuration: '3s'}} />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-5xl font-black text-rose-500 bg-white p-4 rounded-full shadow-2xl rotate-12">
              BOGO
            </div>
          </div>
        </div>
      </div>

      {/* GĐ6.5: chiến dịch sàn slug bogo */}
      <div className="max-w-7xl mx-auto px-4 mt-10">
        <CampaignEventBlock slug="bogo" />
      </div>

      <div className="max-w-7xl mx-auto px-4 mt-16">
        <div className="flex flex-col md:flex-row justify-between items-end mb-8 gap-4">
          <div>
            <h2 className="text-3xl font-bold text-ink mb-2">Deal Mua 1 Tặng 1</h2>
            <p className="text-ink-soft text-lg">Chỉ áp dụng cho các sản phẩm trong danh sách này</p>
          </div>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="animate-pulse bg-white p-4 rounded-2xl shadow-sm space-y-4">
                <div className="bg-gray-200 aspect-square rounded-xl w-full"></div>
                <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                <div className="h-6 bg-gray-200 rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((product) => (
              <div key={product.id} className="bg-white rounded-2xl shadow-sm hover:shadow-xl transition-all border border-line group flex flex-col overflow-hidden">
                <div className="relative">
                  <div className="absolute top-3 left-3 bg-rose-500 text-white text-xs font-black px-3 py-1.5 rounded-full z-10 shadow-md transform -rotate-6 group-hover:rotate-0 transition-transform">
                    MUA 1 TẶNG 1
                  </div>
                  <Link to={`/products/${product.id}`} className="block aspect-square overflow-hidden bg-gray-100">
                    <img
                      src={imageUrl(firstSkuImage(product.skus))}
                      alt={product.translations?.[0]?.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                  </Link>
                </div>
                
                <div className="p-5 flex flex-col flex-1">
                  <Link to={`/products/${product.id}`}>
                    <h3 className="font-medium text-ink line-clamp-2 mb-3 group-hover:text-rose-500 transition-colors h-11 leading-snug">
                      {product.translations?.[0]?.name}
                    </h3>
                  </Link>
                  
                  <div className="mt-auto">
                    <div className="flex items-center gap-2 mb-4">
                      <span className="text-xl font-bold text-rose-500">
                        {formatVND(product.basePrice)}
                      </span>
                    </div>
                    
                    <div className="bg-rose-50 rounded-xl p-3 mb-4 flex items-start gap-2 border border-rose-100">
                      <Gift className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                      <div className="text-sm">
                        <span className="text-rose-700 font-semibold block mb-0.5">Quà tặng kèm:</span>
                        <span className="text-rose-600/80">Cùng loại hoặc sản phẩm trị giá tương đương</span>
                      </div>
                    </div>
                    
                    <Link to={`/products/${product.id}`} className="w-full btn bg-rose-500 text-white hover:bg-rose-600 border-transparent rounded-xl flex items-center justify-center gap-2">
                      Chọn mua ngay
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
