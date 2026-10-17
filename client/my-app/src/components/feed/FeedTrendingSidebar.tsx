import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Award,
  Sparkles,
  TrendingUp,
  Clock,
  Compass,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useMyFollowing } from '../../api/social-feed';
import { FollowButton } from '../FollowButton';
import { useShopsControllerSearchShops } from '../../api/hooks';

export function FeedTrendingSidebar() {
  const { status } = useAuth();
  const { data: following = [] } = useMyFollowing(status === 'authenticated');
  // Gian hàng thật của sàn (thay dữ liệu xưởng giả của bản gốc).
  const { data: shops = [] } = useShopsControllerSearchShops(
    { keyword: '' },
    { query: { select: (res: any) => res.data } },
  );
  const featuredShops = (shops as any[]).filter((s) => (s.productCount ?? 0) > 0).slice(0, 4);

  return (
    <div className="space-y-4 sticky top-20">
      {/* ── 1. TIÊU CHUẨN GIÁM TUYỂN L'ATELIER (Bảo chứng chất lượng) ── */}
      <div className="rounded-sm border border-line bg-paper-emit/50 p-4 shadow-xs space-y-2.5">
        <div className="flex items-center gap-1.5 text-ink pb-2 border-b border-line/40">
          <ShieldCheck size={16} className="text-accent shrink-0" />
          <h4 className="font-bold text-xs uppercase tracking-wider">
            Tiêu Chuẩn Giám Tuyển L'ATELIER
          </h4>
        </div>
        <div className="space-y-2 text-[11px] text-ink-soft leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="text-accent font-bold mt-0.5">•</span>
            <p>
              <strong className="text-ink">100% Chế tác thủ công:</strong> Kiểm duyệt xuất xứ và tay nghề nghệ nhân trước khi xuất xưởng.
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-accent font-bold mt-0.5">•</span>
            <p>
              <strong className="text-ink">Ký quỹ Escrow 3 ngày:</strong> Tiền thanh toán được giữ an toàn tại sàn cho đến khi bạn ưng ý sản phẩm.
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-accent font-bold mt-0.5">•</span>
            <p>
              <strong className="text-ink">Bảo chứng khiếu nại độc lập:</strong> Mỗi xưởng chịu trách nhiệm riêng rẽ trong đơn đa gian hàng.
            </p>
          </div>
        </div>
      </div>

      {/* ── 2. XƯỞNG THỦ CÔNG TIÊU BIỂU (Artisan Houses) ── */}
      <div className="rounded-sm border border-line bg-white p-4 shadow-xs space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-line/40">
          <div className="flex items-center gap-1.5">
            <Sparkles size={14} className="text-accent" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
              Xưởng Thủ Công Tiêu Biểu
            </h3>
          </div>
          <Link
            to="/shops"
            className="text-[10px] font-semibold text-accent hover:underline"
          >
            Tất cả xưởng
          </Link>
        </div>

        <div className="space-y-2.5">
          {featuredShops.length === 0 && (
            <p className="text-[11px] text-ink-soft">Chưa có gian hàng nổi bật.</p>
          )}
          {featuredShops.map((shop) => {
            const avatar = shop.avatar || shop.shopSetting?.avatar;
            return (
              <div
                key={shop.id}
                className="flex items-center justify-between gap-2 p-2 rounded-xs border border-line/40 hover:bg-paper-emit/30 transition-colors"
              >
                <Link
                  to={`/shop/${shop.id}`}
                  className="flex items-center gap-2.5 min-w-0 flex-1 group"
                >
                  {avatar ? (
                    <img
                      src={avatar}
                      alt={shop.shopName}
                      className="w-8 h-8 rounded-full object-cover border border-line shrink-0"
                    />
                  ) : (
                    <span className="w-8 h-8 rounded-full border border-line bg-paper-emit grid place-items-center text-xs font-bold text-ink shrink-0">
                      {String(shop.shopName ?? '?').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <h4 className="font-semibold text-xs text-ink truncate group-hover:text-accent transition-colors">
                      {shop.shopName}
                    </h4>
                    <p className="text-[10px] text-ink-soft truncate">
                      {shop.productCount} sản phẩm
                    </p>
                  </div>
                </Link>

                <div className="shrink-0">
                  <FollowButton sellerId={shop.id} size="xs" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 4. ĐANG THEO DÕI ── */}
      {status === 'authenticated' && following.length > 0 && (
        <div className="rounded-sm border border-line bg-white p-3.5 space-y-2">
          <div className="flex items-center justify-between pb-1.5 border-b border-line/40">
            <h4 className="font-bold text-xs uppercase tracking-wider text-ink">
              Đang Theo Dõi ({following.length})
            </h4>
            <Link
              to="/explore"
              className="text-[10px] font-semibold text-accent hover:underline"
            >
              Tất cả
            </Link>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            {following.slice(0, 4).map((seller) => (
              <Link
                key={seller.id}
                to={`/shop/${seller.id}`}
                className="flex items-center gap-2 p-1 rounded-xs hover:bg-paper-emit transition-colors"
              >
                <img
                  src={seller.shopSetting?.logo || seller.avatar || 'https://images.unsplash.com/photo-1544441893-675973e31985?w=100&q=80'}
                  alt={seller.shopName || seller.name}
                  className="w-6 h-6 rounded-full object-cover border border-line"
                />
                <span className="text-xs text-ink truncate">
                  {seller.shopName || seller.name}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
