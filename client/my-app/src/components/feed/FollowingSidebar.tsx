import React from 'react';
import { Link } from 'react-router-dom';
import { Store, Compass, Users, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useMyFollowing } from '../../api/social-feed';
import { FollowButton } from '../FollowButton';

export function FollowingSidebar() {
  const { status } = useAuth();
  const { data: following = [], isLoading } = useMyFollowing(status === 'authenticated');

  return (
    <div className="rounded-xl border border-line/60 bg-white p-4 shadow-xs sticky top-20">
      <div className="flex items-center justify-between pb-3 border-b border-line/40">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-accent/10 text-accent">
            <Users size={16} />
          </div>
          <div>
            <h3 className="font-bold text-sm text-ink">Đang theo dõi</h3>
            <p className="text-[11px] text-ink-soft">
              {status === 'authenticated'
                ? `${following.length} gian hàng`
                : 'Chưa đăng nhập'}
            </p>
          </div>
        </div>

        <Link
          to="/explore"
          className="text-xs font-semibold text-accent hover:underline flex items-center gap-1"
        >
          <span>Khám phá</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      <div className="mt-3 space-y-2.5 max-h-[calc(100vh-280px)] overflow-y-auto pr-1">
        {status !== 'authenticated' ? (
          <div className="text-center py-6 px-2">
            <Store size={32} className="mx-auto text-ink-soft/40 mb-2" />
            <p className="text-xs text-ink-soft mb-3">
              Đăng nhập để theo dõi các gian hàng yêu thích và nhận thông báo bài đăng mới nhất!
            </p>
            <Link
              to="/login"
              className="inline-block rounded-md bg-accent px-4 py-1.5 text-xs font-semibold text-white hover:bg-accent/90 transition-colors"
            >
              Đăng nhập ngay
            </Link>
          </div>
        ) : isLoading ? (
          <div className="space-y-3 py-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 animate-pulse">
                <div className="h-9 w-9 rounded-full bg-paper" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-3/4 rounded bg-paper" />
                  <div className="h-2 w-1/2 rounded bg-paper" />
                </div>
              </div>
            ))}
          </div>
        ) : following.length === 0 ? (
          <div className="text-center py-6 px-2">
            <Compass size={32} className="mx-auto text-ink-soft/40 mb-2" />
            <p className="text-xs font-medium text-ink mb-1">
              Bạn chưa theo dõi gian hàng nào
            </p>
            <p className="text-[11px] text-ink-soft mb-3">
              Khám phá các gian hàng uy tín trên sàn để nhận cập nhật hàng mới & ưu đãi độc quyền.
            </p>
            <Link
              to="/explore"
              className="inline-flex items-center gap-1 rounded-md border border-accent bg-accent/5 px-3 py-1.5 text-xs font-semibold text-accent hover:bg-accent hover:text-white transition-colors"
            >
              <span>Tìm gian hàng</span>
              <ArrowRight size={12} />
            </Link>
          </div>
        ) : (
          following.map((seller) => {
            const avatar = seller.shopSetting?.logo || seller.avatar;
            const shopName = seller.shopName || seller.name;
            return (
              <div
                key={seller.id}
                className="flex items-center justify-between gap-2 p-1.5 rounded-lg hover:bg-paper/70 transition-colors group"
              >
                <Link
                  to={`/shop/${seller.id}`}
                  className="flex items-center gap-2.5 min-w-0 flex-1"
                >
                  <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-line bg-paper">
                    {avatar ? (
                      <img
                        src={avatar}
                        alt={shopName}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="grid h-full w-full place-items-center bg-accent/10 text-accent font-bold text-xs">
                        <Store size={14} />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink group-hover:text-accent truncate transition-colors">
                      {shopName}
                    </p>
                    <p className="text-[10px] text-ink-soft">
                      {seller._count.createdProducts} sản phẩm
                    </p>
                  </div>
                </Link>

                <div className="shrink-0">
                  <FollowButton
                    sellerId={seller.id}
                    initialFollowing={true}
                    size="xs"
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-line/40">
        <Link
          to="/explore"
          className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-line/80 py-2 text-xs font-semibold text-ink hover:bg-paper hover:border-line transition-all"
        >
          <Compass size={14} className="text-accent" />
          <span>Khám phá thêm người bán</span>
        </Link>
      </div>
    </div>
  );
}
