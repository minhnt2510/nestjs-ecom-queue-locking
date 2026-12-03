import { Link } from 'react-router-dom';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useMyFollowing } from '@/features/feed/api/feed';
import { FollowButton } from '@/features/feed/components/FollowButton';
import { useShopsControllerSearchShops } from '@/api/hooks';
import { tr } from '@/lib/i18n';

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
      {/* ── 1. TIÊU CHUẨN GIÁM TUYỂN VENDARIA (Bảo chứng chất lượng) ── */}
      <div className="rounded-sm border border-line bg-paper-emit/50 p-4 shadow-xs space-y-2.5">
        <div className="flex items-center gap-1.5 text-ink pb-2 border-b border-line/40">
          <ShieldCheck size={16} className="text-accent shrink-0" />
          <h4 className="font-bold text-xs uppercase tracking-wider">
            {tr('feed.tieu_chuan_giam_tuyen_vendaria')}
          </h4>
        </div>
        <div className="space-y-2 text-[11px] text-ink-soft leading-relaxed">
          <div className="flex items-start gap-2">
            <span className="text-accent font-bold mt-0.5">•</span>
            <p>
              <strong className="text-ink">{tr('feed.100_che_tac_thu_cong')}</strong> {tr('feed.kiem_duyet_xuat_xu_va_tay')}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-accent font-bold mt-0.5">•</span>
            <p>
              <strong className="text-ink">{tr('feed.ky_quy_escrow_3_ngay')}</strong> {tr('feed.tien_thanh_toan_duoc_giu_an')}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="text-accent font-bold mt-0.5">•</span>
            <p>
              <strong className="text-ink">{tr('feed.bao_chung_khieu_nai_doc_lap')}</strong> {tr('feed.moi_xuong_chiu_trach_nhiem_rieng')}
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
              {tr('feed.xuong_thu_cong_tieu_bieu')}
            </h3>
          </div>
          <Link
            to="/shops"
            className="text-[10px] font-semibold text-accent hover:underline"
          >
            {tr('feed.tat_ca_xuong')}
          </Link>
        </div>

        <div className="space-y-2.5">
          {featuredShops.length === 0 && (
            <p className="text-[11px] text-ink-soft">{tr('feed.chua_co_gian_hang_noi_bat')}</p>
          )}
          {featuredShops.map((shop) => {
            const avatar = shop.avatar || shop.shop?.logo;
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
                      {shop.productCount} {tr('feed.san_pham')}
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
              {tr('feed.dang_theo_doi_3')}{following.length})
            </h4>
            <Link
              to="/shops"
              className="text-[10px] font-semibold text-accent hover:underline"
            >
              {tr('feed.tat_ca')}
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
                  src={seller.shop?.logo || seller.avatar || '/uploads/feed/artisan_stories/artisan_01.jpg'}
                  alt={seller.shop?.name || seller.name}
                  className="w-6 h-6 rounded-full object-cover border border-line"
                />
                <span className="text-xs text-ink truncate">
                  {seller.shop?.name || seller.name}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
