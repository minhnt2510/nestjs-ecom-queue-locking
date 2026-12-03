import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Gem, PackageCheck, PackageOpen, RefreshCcw, ShieldCheck, Watch } from 'lucide-react';
import { tr } from '@/lib/i18n';

const CATEGORY = { LEATHER: 43, WATCH_JEWEL: 44, SCENT: 45, DECOR: 46 } as const;

interface Badge {
  icon: ReactNode;
  title: string;
  desc: string;
}

/** Cam kết của xưởng theo ngành hàng — khớp mục "Bảo hành & đổi trả" trong mô tả sản phẩm. */
function warrantyBadge(categoryId: number | undefined, productName: string): Badge {
  const name = productName.toLocaleLowerCase('vi');
  if (categoryId === CATEGORY.LEATHER)
    return { icon: <ShieldCheck size={18} aria-hidden />, title: tr('catalog.bao_hanh_da_2_nam'), desc: tr('catalog.bao_duong_lam_sach_tron_doi') };
  if (name.includes('đồng hồ'))
    return { icon: <Watch size={18} aria-hidden />, title: tr('catalog.bao_hanh_may_24_thang'), desc: tr('catalog.chinh_day_thay_pin_mien_phi') };
  if (name.includes('kính'))
    return { icon: <ShieldCheck size={18} aria-hidden />, title: tr('catalog.bao_hanh_gong_12_thang'), desc: tr('catalog.siet_oc_chinh_cang_mien_phi') };
  if (name.includes('bút'))
    return { icon: <ShieldCheck size={18} aria-hidden />, title: tr('catalog.bao_hanh_12_thang'), desc: tr('catalog.co_che_but_ngoi_va_nap') };
  if (categoryId === CATEGORY.WATCH_JEWEL)
    return { icon: <Gem size={18} aria-hidden />, title: tr('catalog.lam_sang_bac_tron_doi'), desc: tr('catalog.cam_ket_chat_lieu_bac_925') };
  if (categoryId === CATEGORY.DECOR)
    return { icon: <PackageCheck size={18} aria-hidden />, title: tr('catalog.vo_khi_giao_doi_moi'), desc: tr('catalog.dong_goi_chong_soc_5_lop') };
  if (categoryId === CATEGORY.SCENT)
    return { icon: <PackageCheck size={18} aria-hidden />, title: tr('catalog.niem_phong_nguyen_ven'), desc: tr('catalog.vo_ro_ri_khi_giao_duoc') };
  return { icon: <BadgeCheck size={18} aria-hidden />, title: tr('catalog.may_thu_cong_tai_tiem'), desc: tr('catalog.hoan_tien_neu_khong_dung_mo') };
}

export function TrustBadges({ categoryId, productName, hasSizes }: { categoryId?: number; productName: string; hasSizes: boolean }) {
  const badges: Badge[] = [
    warrantyBadge(categoryId, productName),
    hasSizes
      ? { icon: <RefreshCcw size={18} aria-hidden />, title: tr('catalog.doi_size_mien_phi_7_ngay'), desc: tr('catalog.san_pham_chua_qua_su_dung') }
      : { icon: <RefreshCcw size={18} aria-hidden />, title: tr('catalog.doi_tra_trong_7_ngay'), desc: tr('catalog.loi_hoac_khong_dung_mo_ta') },
    { icon: <PackageOpen size={18} aria-hidden />, title: tr('catalog.dong_kiem_khi_nhan'), desc: tr('catalog.mo_hop_kiem_tra_truoc_khi') },
  ];
  return (
    <div className="mt-5 rounded-lg border border-line bg-paper-emit/40 p-3">
      <ul className="grid gap-3 sm:grid-cols-3">
        {badges.map((b) => (
          <li key={b.title} className="flex items-start gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-accent shadow-xs">{b.icon}</span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-ink">{b.title}</span>
              <span className="block text-[11px] leading-snug text-ink-soft">{b.desc}</span>
            </span>
          </li>
        ))}
      </ul>
      <Link to="/chinh-sach/quy-che#cam-ket" className="mt-2.5 inline-block text-[11px] font-semibold text-accent hover:underline">
        {tr('catalog.xem_chi_tiet_cam_ket_dich')}
      </Link>
    </div>
  );
}
