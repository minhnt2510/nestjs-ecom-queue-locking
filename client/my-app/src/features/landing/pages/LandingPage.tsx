import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  Bot,
  ChartNoAxesColumn,
  CreditCard,
  Gavel,
  MapPinned,
  MessagesSquare,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tags,
  Truck,
  Undo2,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/features/auth/context/AuthContext';
import { PORTALS, type Portal } from '@/features/auth/constants/portals';
import { getRoleHome, getRoleName } from '@/features/auth/constants/roles';
import { markWelcomeSeen } from '@/features/landing/utils/welcome';
import { tr } from '@/lib/i18n';

interface PortalCard {
  portal: Portal;
  icon: LucideIcon;
  image?: string;
  features: { icon: LucideIcon; text: string }[];
  secondary?: { to: string; label: string };
}

const PORTAL_CARDS: PortalCard[] = [
  {
    portal: 'buyer',
    icon: ShoppingBag,
    image: '/uploads/products/jewelry_watches/jewel_01.jpg',
    features: [
      { icon: ShoppingBag, text: tr('landing.mot_gio_hang_cho_nhieu_shop') },
      { icon: CreditCard, text: tr('landing.thanh_toan_vnpay_vietqr_hoac_cod') },
      { icon: MapPinned, text: tr('landing.theo_doi_don_tren_ban_do') },
      { icon: MessagesSquare, text: tr('landing.chat_truc_tiep_voi_shop_tro') },
    ],
    secondary: { to: '/register', label: tr('landing.tao_tai_khoan') },
  },
  {
    portal: 'seller',
    icon: Store,
    image: '/uploads/feed/artisan_stories/artisan_03.jpg',
    features: [
      { icon: Package, text: tr('landing.san_pham_phan_loai_ton_kho') },
      { icon: Truck, text: tr('landing.xu_ly_don_in_van_don') },
      { icon: Tags, text: tr('landing.voucher_flash_sale_combo_bai_dang') },
      { icon: Wallet, text: tr('landing.doanh_thu_ve_vi_shop_rut') },
      { icon: Bot, text: tr('landing.tro_ly_ai_viet_mo_ta') },
    ],
    secondary: { to: '/register-seller', label: tr('landing.dang_ky_ban_hang') },
  },
  {
    portal: 'admin',
    icon: ShieldCheck,
    features: [
      { icon: BadgeCheck, text: tr('landing.duyet_ho_so_mo_shop_va') },
      { icon: Tags, text: tr('landing.gui_thong_bao_toan_san_giam') },
      { icon: Gavel, text: tr('landing.phan_xu_khieu_nai_doi_tra') },
      { icon: ChartNoAxesColumn, text: tr('landing.doi_soat_thanh_toan_duyet_rut') },
    ],
  },
];

const STEPS = [
  { title: tr('landing.mo_shop'), text: tr('landing.nguoi_ban_dang_ky_san_duyet') },
  { title: tr('landing.dat_hang'), text: tr('landing.nguoi_mua_chon_hang_tu_nhieu') },
  { title: tr('landing.giao_hang'), text: tr('landing.shop_xac_nhan_giao_cho_hang') },
  { title: tr('landing.doi_soat'), text: tr('landing.don_hoan_tat_tien_ve_vi') },
];

const HERO_IMAGES = [
  '/uploads/products/decor_ceramics/decor_01.jpg',
  '/uploads/products/leather_bespoke/leather_01.jpg',
  '/uploads/feed/artisan_stories/artisan_01.jpg',
  '/uploads/products/scent_tea/scent_01.jpg',
];

/** Trang giới thiệu app + chọn một trong 3 cổng đăng nhập. */
export function LandingPage() {
  const { user, status } = useAuth();
  const role = getRoleName(user?.role);

  useEffect(() => {
    markWelcomeSeen();
    if (window.location.hash === '#portals') {
      document.getElementById('portals')?.scrollIntoView();
    }
  }, []);

  return (
    <div className="min-h-svh bg-paper text-ink">
      {/* ---------- thanh trên ---------- */}
      <header className="absolute inset-x-0 top-0 z-20">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 lg:px-8">
          <span className="logo logo--light">
            Vendaria<span className="period period--light" aria-hidden />
          </span>
          <nav className="flex items-center gap-2 text-sm sm:gap-5">
            <a href="#portals" className="hidden text-white/75 transition-colors hover:text-white sm:inline">
              {tr('landing.cong_dang_nhap')}
            </a>
            <a href="#how" className="hidden text-white/75 transition-colors hover:text-white sm:inline">
              {tr('landing.cach_hoat_dong')}
            </a>
            {status === 'authenticated' ? (
              <Link to={getRoleHome(role)} className="btn btn--gold btn--sm">
                {tr('landing.vao')} {role === 'ADMIN' ? tr('landing.trang_quan_tri') : role === 'SELLER' ? tr('landing.kenh_ban') : tr('landing.san')}
              </Link>
            ) : (
              <Link to="/" className="btn btn--invert btn--sm">
                {tr('landing.xem_san')}
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* ---------- hero ---------- */}
      <section
        className="relative overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(1100px 560px at 82% -8%, rgba(191,155,48,0.28), transparent 55%),' +
            'radial-gradient(900px 640px at 108% 92%, rgba(179,18,23,0.5), transparent 62%),' +
            'linear-gradient(155deg, #26201a 0%, #15110d 100%)',
        }}
      >
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-20 pt-32 lg:grid-cols-[1.1fr_1fr] lg:px-8 lg:pb-28 lg:pt-40">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              {tr('landing.san_thuong_mai_dien_tu_da')}
            </p>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] text-white sm:text-6xl lg:text-7xl">
              {tr('landing.mua_sam_mo_shop')}
              <br />
              {tr('landing.va_van_hanh_san')}
              <span className="text-gold"> {tr('landing.mot_noi')}</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/70">
              {tr('landing.vendaria_ket_noi_nguoi_mua_voi')}
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#portals" className="btn btn--primary">
                {tr('landing.chon_cong_dang_nhap')} <ArrowRight size={16} aria-hidden />
              </a>
              <Link to="/" className="btn btn--invert">
                {tr('landing.xem_san_khong_can_dang_nhap')}
              </Link>
            </div>
          </div>

          {/* ảnh demo xếp lệch */}
          <div className="relative hidden h-[460px] lg:block" aria-hidden>
            {HERO_IMAGES.map((src, i) => (
              <img
                key={src}
                src={src}
                alt=""
                loading={i === 0 ? 'eager' : 'lazy'}
                className="absolute rounded-xl object-cover shadow-2xl ring-1 ring-white/10"
                style={
                  [
                    { left: '4%', top: '6%', width: '44%', height: '58%' },
                    { right: '2%', top: '0%', width: '40%', height: '46%' },
                    { left: '22%', bottom: '0%', width: '38%', height: '42%' },
                    { right: '8%', bottom: '6%', width: '30%', height: '44%' },
                  ][i]
                }
              />
            ))}
          </div>
        </div>
      </section>

      {/* ---------- 3 cổng ---------- */}
      <section id="portals" className="mx-auto max-w-7xl scroll-mt-8 px-4 py-20 lg:px-8">
        <div className="max-w-2xl">
          <p className="eyebrow">{tr('landing.ba_vai_tro_ba_cong')}</p>
          <h2 className="section-title mt-2">{tr('landing.ban_vao_san_voi_vai_tro')}</h2>
          <p className="lede mt-3">
            {tr('landing.moi_cong_co_trang_dang_nhap')}
          </p>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {PORTAL_CARDS.map((card) => {
            const config = PORTALS[card.portal];
            const Icon = card.icon;
            const dark = card.portal === 'admin';
            return (
              <article
                key={card.portal}
                className={
                  'flex flex-col overflow-hidden rounded-xl border ' +
                  (dark ? 'border-[#2d2620] bg-[#1c1815] text-white' : 'border-line bg-white')
                }
                style={{ boxShadow: 'var(--shadow-card)' }}
              >
                <div className="relative h-40 overflow-hidden">
                  {card.image ? (
                    <img src={card.image} alt="" loading="lazy" className="h-full w-full object-cover" />
                  ) : (
                    <div
                      className="h-full w-full"
                      style={{
                        backgroundImage:
                          'radial-gradient(400px 200px at 80% 0%, rgba(191,155,48,0.35), transparent 60%),' +
                          'linear-gradient(135deg, #2d1215 0%, #15110d 100%)',
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <span className="absolute bottom-4 left-5 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 text-accent shadow">
                    <Icon size={20} aria-hidden />
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className={'font-display text-3xl ' + (dark ? 'text-white' : 'text-ink')}>
                    {card.portal === 'buyer' ? tr('landing.nguoi_mua') : config.label}
                  </h3>
                  <p className={'mt-2 text-sm leading-relaxed ' + (dark ? 'text-white/65' : 'text-ink-soft')}>
                    {config.lede}
                  </p>
                  <ul className="mt-5 flex flex-1 flex-col gap-3">
                    {card.features.map((f) => {
                      const FIcon = f.icon;
                      return (
                        <li key={f.text} className="flex gap-3 text-sm">
                          <FIcon size={16} className={'mt-0.5 shrink-0 ' + (dark ? 'text-gold' : 'text-accent')} aria-hidden />
                          <span className={dark ? 'text-white/85' : 'text-ink'}>{f.text}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <Link to={config.loginPath} className={'btn ' + (dark ? 'btn--gold' : 'btn--primary')}>
                      {tr('landing.dang_nhap')} {card.portal === 'buyer' ? tr('landing.mua_sam') : config.label.toLowerCase()}
                    </Link>
                    {card.secondary && (
                      <Link
                        to={card.secondary.to}
                        className="text-sm font-semibold text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
                      >
                        {card.secondary.label}
                      </Link>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* ---------- cách hoạt động ---------- */}
      <section id="how" className="scroll-mt-8 border-y border-line bg-paper-emit">
        <div className="mx-auto max-w-7xl px-4 py-20 lg:px-8">
          <p className="eyebrow">{tr('landing.cach_hoat_dong')}</p>
          <h2 className="section-title mt-2">{tr('landing.mot_don_hang_di_qua_san')}</h2>
          <ol className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step, i) => (
              <li key={step.title} className="relative">
                <span className="font-display text-5xl text-accent/80">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-3 text-lg font-semibold text-ink">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{step.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-ink-soft">
            <span className="flex items-center gap-2"><Undo2 size={16} className="text-accent" aria-hidden /> {tr('landing.doi_tra_hoan_tien_co_san')}</span>
            <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-accent" aria-hidden /> {tr('landing.shop_va_san_pham_duoc_duyet')}</span>
            <span className="flex items-center gap-2"><Wallet size={16} className="text-accent" aria-hidden /> {tr('landing.tien_ve_vi_shop_sau_khi')}</span>
          </div>
        </div>
      </section>

      {/* ---------- chân trang ---------- */}
      <footer className="bg-[#1c1815] text-white/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 text-sm sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <span className="logo logo--light">
            Vendaria<span className="period period--light" aria-hidden />
          </span>
          <p>{tr('landing.khoa_luan_tot_nghiep_nestjs_prisma')}</p>
          <div className="flex gap-5">
            <Link to={PORTALS.buyer.loginPath} className="hover:text-white">{tr('landing.nguoi_mua')}</Link>
            <Link to={PORTALS.seller.loginPath} className="hover:text-white">{tr('landing.nguoi_ban')}</Link>
            <Link to={PORTALS.admin.loginPath} className="hover:text-white">{tr('landing.quan_tri')}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
