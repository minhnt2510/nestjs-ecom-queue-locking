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
      { icon: ShoppingBag, text: 'Một giỏ hàng cho nhiều shop, áp voucher sàn và voucher shop' },
      { icon: CreditCard, text: 'Thanh toán VNPAY, VietQR hoặc COD' },
      { icon: MapPinned, text: 'Theo dõi đơn trên bản đồ, đổi trả và hoàn tiền' },
      { icon: MessagesSquare, text: 'Chat trực tiếp với shop, trợ lý AI gợi ý mua sắm' },
    ],
    secondary: { to: '/register', label: 'Tạo tài khoản' },
  },
  {
    portal: 'seller',
    icon: Store,
    image: '/uploads/feed/artisan_stories/artisan_03.jpg',
    features: [
      { icon: Package, text: 'Sản phẩm, phân loại, tồn kho, nhập Excel hàng loạt' },
      { icon: Truck, text: 'Xử lý đơn, in vận đơn, giao hàng và đổi trả' },
      { icon: Tags, text: 'Voucher, flash sale, combo, đăng ký chiến dịch của sàn' },
      { icon: Wallet, text: 'Doanh thu về ví shop, rút tiền về ngân hàng' },
      { icon: Bot, text: 'Trợ lý AI viết mô tả, gợi ý giá, trả lời khách' },
    ],
    secondary: { to: '/register-seller', label: 'Đăng ký bán hàng' },
  },
  {
    portal: 'admin',
    icon: ShieldCheck,
    features: [
      { icon: BadgeCheck, text: 'Duyệt hồ sơ mở shop và kiểm duyệt sản phẩm' },
      { icon: Tags, text: 'Tạo chiến dịch, duyệt shop đăng ký tham gia' },
      { icon: Gavel, text: 'Phân xử khiếu nại đổi trả giữa người mua và shop' },
      { icon: ChartNoAxesColumn, text: 'Đối soát thanh toán, duyệt rút tiền, thống kê toàn sàn' },
    ],
  },
];

const STEPS = [
  { title: 'Mở shop', text: 'Người bán đăng ký, sàn duyệt hồ sơ và sản phẩm trước khi lên kệ.' },
  { title: 'Đặt hàng', text: 'Người mua chọn hàng từ nhiều shop, áp mã giảm giá và thanh toán.' },
  { title: 'Giao hàng', text: 'Shop xác nhận, giao cho hãng vận chuyển, người mua theo dõi từng chặng.' },
  { title: 'Đối soát', text: 'Đơn hoàn tất, tiền về ví shop. Sàn đối soát và duyệt rút tiền.' },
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
              Cổng đăng nhập
            </a>
            <a href="#how" className="hidden text-white/75 transition-colors hover:text-white sm:inline">
              Cách hoạt động
            </a>
            {status === 'authenticated' ? (
              <Link to={getRoleHome(role)} className="btn btn--gold btn--sm">
                Vào {role === 'ADMIN' ? 'trang quản trị' : role === 'SELLER' ? 'kênh bán' : 'sàn'}
              </Link>
            ) : (
              <Link to="/" className="btn btn--invert btn--sm">
                Xem sàn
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
              Sàn thương mại điện tử đa người bán
            </p>
            <h1 className="mt-5 font-display text-5xl leading-[1.02] text-white sm:text-6xl lg:text-7xl">
              Mua sắm, mở shop
              <br />
              và vận hành sàn
              <span className="text-gold"> — một nơi.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-relaxed text-white/70">
              Vendaria kết nối người mua với các shop thủ công, thời trang và đồ sưu tầm được tuyển chọn.
              Người mua đặt hàng và thanh toán online, shop quản lý toàn bộ việc bán hàng, quản trị viên
              kiểm duyệt và đối soát cho cả sàn.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="#portals" className="btn btn--primary">
                Chọn cổng đăng nhập <ArrowRight size={16} aria-hidden />
              </a>
              <Link to="/" className="btn btn--invert">
                Xem sàn không cần đăng nhập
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
          <p className="eyebrow">Ba vai trò — ba cổng</p>
          <h2 className="section-title mt-2">Bạn vào sàn với vai trò nào?</h2>
          <p className="lede mt-3">
            Mỗi cổng có trang đăng nhập riêng và chỉ mở cho đúng loại tài khoản. Chỉ tài khoản người mua
            mới đặt hàng được; người bán và quản trị viên dùng cổng của mình để vận hành.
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
                    {card.portal === 'buyer' ? 'Người mua' : config.label}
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
                      Đăng nhập {card.portal === 'buyer' ? 'mua sắm' : config.label.toLowerCase()}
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
          <p className="eyebrow">Cách hoạt động</p>
          <h2 className="section-title mt-2">Một đơn hàng đi qua sàn như thế nào</h2>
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
            <span className="flex items-center gap-2"><Undo2 size={16} className="text-accent" aria-hidden /> Đổi trả, hoàn tiền có sàn phân xử</span>
            <span className="flex items-center gap-2"><ShieldCheck size={16} className="text-accent" aria-hidden /> Shop và sản phẩm được duyệt trước khi bán</span>
            <span className="flex items-center gap-2"><Wallet size={16} className="text-accent" aria-hidden /> Tiền về ví shop sau khi đơn hoàn tất</span>
          </div>
        </div>
      </section>

      {/* ---------- chân trang ---------- */}
      <footer className="bg-[#1c1815] text-white/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 text-sm sm:flex-row sm:items-center sm:justify-between lg:px-8">
          <span className="logo logo--light">
            Vendaria<span className="period period--light" aria-hidden />
          </span>
          <p>Khóa luận tốt nghiệp — NestJS · Prisma · PostgreSQL · React</p>
          <div className="flex gap-5">
            <Link to={PORTALS.buyer.loginPath} className="hover:text-white">Người mua</Link>
            <Link to={PORTALS.seller.loginPath} className="hover:text-white">Người bán</Link>
            <Link to={PORTALS.admin.loginPath} className="hover:text-white">Quản trị</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
