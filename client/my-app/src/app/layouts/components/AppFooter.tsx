import { Link } from 'react-router-dom';
import { AtSign, Camera, Globe, Play } from 'lucide-react';
import { tr } from '@/lib/i18n';

const FOOTER_COLUMNS: Array<{
  title: string;
  links: Array<{ label: string; to?: string }>;
}> = [
  {
    title: tr('app.cham_soc_khach_hang'),
    links: [
      { label: tr('app.quy_che_hoat_dong'), to: '/chinh-sach/quy-che' },
      { label: tr('app.kham_pha_cac_gian_hang'), to: '/shops' },
      { label: tr('app.dang_ky_mo_gian_hang'), to: '/register-seller' },
      { label: tr('app.kenh_nguoi_ban'), to: '/seller' },
    ],
  },
  {
    title: tr('app.ve_san'),
    links: [
      { label: tr('app.gioi_thieu_ve_vendaria'), to: '/chinh-sach/quy-che' },
      { label: tr('app.dieu_khoan_su_dung'), to: '/chinh-sach/dieu-khoan' },
      { label: tr('app.chinh_sach_bao_mat'), to: '/chinh-sach/chinh-sach-bao-mat' },
    ],
  },
  {
    title: tr('app.thanh_toan_van_chuyen'),
    links: [
      { label: tr('app.cac_phuong_thuc_thanh_toan'), to: '/cart' },
      { label: tr('app.chinh_sach_van_chuyen'), to: '/chinh-sach/quy-che' },
      { label: tr('app.tra_cuu_don_hang'), to: '/orders' },
    ],
  },
];

const SOCIALS = [
  { label: 'Website', icon: Globe },
  { label: 'Instagram', icon: Camera },
  { label: 'YouTube', icon: Play },
  { label: tr('app.lien_he'), icon: AtSign },
];

export function AppFooter() {
  return (
    <footer className="mt-10 bg-[var(--footer-bg)]">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {/* thương hiệu */}
        <div>
          <p className="logo logo--light">
            Vendaria
            <span className="period period--light" aria-hidden />
          </p>
          <p className="mt-3 text-xs leading-relaxed text-white/50">
            {tr('app.nen_tang_thuong_mai_dien_tu')}
          </p>
          <div className="mt-4 flex items-center gap-2">
            {SOCIALS.map(({ label, icon: Icon }) => (
              <Link
                key={label}
                to="/"
                aria-label={label}
                className="grid h-8 w-8 place-items-center bg-white/10 text-white/70 transition-colors hover:bg-accent hover:text-white"
              >
                <Icon size={15} aria-hidden />
              </Link>
            ))}
          </div>
        </div>

        {FOOTER_COLUMNS.map((col) => (
          <div key={col.title}>
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-white">
              {col.title}
            </p>
            <ul className="flex flex-col gap-2">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to ?? '/'}
                    className="text-white/50 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-white/40">
          <span>{tr('app.2026_vendaria_khoa_luan_tot_nghiep')}</span>
          <span>NestJS · Prisma · React</span>
        </div>
      </div>
    </footer>
  );
}
