import React from 'react';
import { Link } from 'react-router-dom';
import {
  Store,
  Compass,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  Feather,
} from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useMyFollowing, useFeaturedSocialSellers } from '../../api/social-feed';
import { FollowButton } from '../FollowButton';

export function FollowingSidebar() {
  const { status } = useAuth();
  const { data: following = [], isLoading: isFollowingLoading } = useMyFollowing(
    status === 'authenticated',
  );
  const { data: featuredSellers = [], isLoading: isFeaturedLoading } =
    useFeaturedSocialSellers();

  const followedIds = new Set(following.map((s) => s.id));
  const suggestedSellers = featuredSellers.filter((s) => !followedIds.has(s.id)).slice(0, 4);

  return (
    <div className="space-y-4 sticky top-20">
      {/* ── CARD 1: ĐANG THEO DÕI (FOLLOWING) ── */}
      <div className="rounded-xs border border-line/70 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between pb-3 border-b border-line/40">
          <div>
            <span className="text-[9px] font-bold uppercase tracking-widest text-accent">
              DANH SÁCH RIÊNG
            </span>
            <h3 className="font-bold text-sm text-ink">Đang theo dõi</h3>
            <p className="text-[11px] text-ink-soft">
              {status === 'authenticated'
                ? `${following.length} gian hàng đã chọn`
                : 'Chưa đăng nhập'}
            </p>
          </div>

          <Link
            to="/explore"
            className="text-xs font-semibold uppercase tracking-wider text-accent hover:underline flex items-center gap-1"
          >
            <span>Tất cả</span>
            <ArrowRight size={12} />
          </Link>
        </div>

        <div className="mt-3 space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin">
          {status !== 'authenticated' ? (
            <div className="text-center py-4 px-2">
              <Store size={24} className="mx-auto text-ink-soft/40 mb-2" />
              <p className="text-xs text-ink-soft mb-2.5 leading-relaxed">
                Đăng nhập để theo dõi các thương hiệu thủ công và nhận thông báo mở bán sớm nhất.
              </p>
              <Link
                to="/login"
                className="inline-block rounded-xs bg-accent px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-accent-strong transition-colors"
              >
                Đăng nhập ngay
              </Link>
            </div>
          ) : isFollowingLoading ? (
            <div className="space-y-2.5 py-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 animate-pulse">
                  <div className="h-8 w-8 rounded-full bg-paper" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3 w-3/4 rounded bg-paper" />
                    <div className="h-2 w-1/2 rounded bg-paper" />
                  </div>
                </div>
              ))}
            </div>
          ) : following.length === 0 ? (
            <div className="text-center py-4 px-2">
              <Compass size={24} className="mx-auto text-ink-soft/40 mb-2" />
              <p className="text-xs font-semibold text-ink mb-1">
                Bạn chưa theo dõi xưởng nào
              </p>
              <p className="text-[11px] text-ink-soft mb-2 leading-relaxed">
                Theo dõi các nghệ nhân bên dưới để nhận cập nhật trực tiếp tại đây.
              </p>
            </div>
          ) : (
            following.map((seller) => {
              const avatar = seller.shopSetting?.logo || seller.avatar;
              const shopName = seller.shopName || seller.name;
              return (
                <div
                  key={seller.id}
                  className="flex items-center justify-between gap-2 p-1.5 rounded-xs hover:bg-paper-emit/60 transition-colors group"
                >
                  <Link
                    to={`/shop/${seller.id}`}
                    className="flex items-center gap-2.5 min-w-0 flex-1"
                  >
                    <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full border border-line bg-paper-emit">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={shopName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center bg-accent-soft text-accent font-bold text-xs">
                          {shopName.slice(0, 1)}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-ink group-hover:text-accent truncate transition-colors">
                        {shopName}
                      </p>
                      <p className="text-[10px] text-ink-soft">
                        {seller._count.createdProducts} tác phẩm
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
      </div>

      {/* ── CARD 2: GỢI Ý NGHỆ NHÂN & NHÀ MỐT (SUGGESTED ARTISANS) ── */}
      {suggestedSellers.length > 0 && (
        <div className="rounded-xs border border-line/70 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-line/40">
            <div className="flex items-center gap-1.5">
              <Sparkles size={13} className="text-accent" />
              <h3 className="font-bold text-xs uppercase tracking-wider text-ink">
                Gợi Ý Nhà Mốt Nghệ Nhân
              </h3>
            </div>
            <Link
              to="/explore"
              className="text-[10px] font-bold uppercase tracking-wider text-accent hover:underline"
            >
              Xem thêm
            </Link>
          </div>

          <div className="mt-3 space-y-2.5">
            {suggestedSellers.map((seller) => {
              const avatar = seller.shopSetting?.logo || seller.avatar;
              const shopName = seller.shopName || seller.name;
              const specialty =
                seller.shopSetting?.description?.split('•')[0]?.trim() || 'Thủ công mỹ nghệ';

              return (
                <div
                  key={seller.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-xs border border-line/40 hover:border-line-strong hover:bg-paper-emit/40 transition-colors"
                >
                  <Link
                    to={`/shop/${seller.id}`}
                    className="flex items-center gap-2.5 min-w-0 flex-1"
                  >
                    <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-accent/30 bg-paper-emit">
                      {avatar ? (
                        <img
                          src={avatar}
                          alt={shopName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center bg-accent-soft text-accent font-bold text-xs">
                          {shopName.slice(0, 1)}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate hover:text-accent transition-colors">
                        {shopName}
                      </p>
                      <p className="text-[10px] text-accent font-medium truncate">
                        {specialty}
                      </p>
                      <p className="text-[10px] text-ink-soft">
                        {seller._count.sellerFollowers} người theo dõi
                      </p>
                    </div>
                  </Link>

                  <div className="shrink-0">
                    <FollowButton
                      sellerId={seller.id}
                      initialFollowing={seller.isFollowing}
                      size="xs"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── CARD 3: TÔN CHỈ CHẾ TÁC THỦ CÔNG (CRAFT MANIFESTO) ── */}
      <div className="rounded-xs border border-line-strong bg-[#FBF9F5] p-4 shadow-xs">
        <div className="flex items-center gap-2 pb-2.5 border-b border-line/50">
          <Feather size={14} className="text-accent" />
          <h4 className="text-[10px] font-bold uppercase tracking-widest text-ink">
            Tôn Chỉ Chế Tác Thủ Công
          </h4>
        </div>

        <ul className="mt-3 space-y-2.5 text-xs text-ink-soft leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="font-bold text-accent text-[11px] mt-0.5">•</span>
            <div>
              <strong className="text-ink font-semibold">Vật liệu bản địa tuyển lựa:</strong>{' '}
              Ưu tiên tơ tằm, da mộc thảo mộc, đất sét hỏa biến nguyên bản.
            </div>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-accent text-[11px] mt-0.5">•</span>
            <div>
              <strong className="text-ink font-semibold">Chế tác hữu hạn:</strong>{' '}
              Mỗi tác phẩm là độc bản, tôn trọng nhịp điệu lao động chậm rãi và kỹ nghệ gia truyền.
            </div>
          </li>
          <li className="flex items-start gap-2">
            <span className="font-bold text-accent text-[11px] mt-0.5">•</span>
            <div>
              <strong className="text-ink font-semibold">Gắn kết nghệ nhân:</strong>{' '}
              Người mua đối thoại và nhận hỗ trợ bảo hành trực tiếp từ chính người làm ra sản phẩm.
            </div>
          </li>
        </ul>

        <div className="mt-4 pt-3 border-t border-line/50">
          <Link
            to="/explore"
            className="w-full flex items-center justify-center gap-1.5 rounded-xs border border-line-strong bg-white py-1.5 text-[11px] font-bold uppercase tracking-wider text-ink hover:bg-ink hover:text-white transition-colors"
          >
            <Compass size={13} className="text-accent" />
            <span>Khám phá các xưởng nghề</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
