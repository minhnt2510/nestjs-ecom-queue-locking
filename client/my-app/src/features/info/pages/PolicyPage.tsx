import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { tr } from '@/lib/i18n';

/**
 * Trang thông tin tĩnh của sàn: Quy chế hoạt động, Điều khoản sử dụng, Chính sách bảo mật.
 * Nội dung mô tả đúng cách hệ thống đang chạy (số liệu lấy từ code: phí sàn, hạn trả hàng, hạn xác nhận...).
 * Vendaria là sản phẩm khóa luận tốt nghiệp, không phải doanh nghiệp đang kinh doanh.
 */
type Section = { heading: string; items: string[]; id?: string };
type Policy = { title: string; lead: string; sections: Section[] };

const POLICIES: Record<string, Policy> = {
  'quy-che': {
    title: tr('info.quy_che_hoat_dong'),
    lead: tr('info.vendaria_la_san_thuong_mai_dien'),
    sections: [
      {
        heading: tr('info.cac_ben_tham_gia'),
        items: [
          tr('info.nguoi_mua_tim_dat_mua_san'),
          tr('info.nguoi_ban_tao_tai_khoan_ban'),
          tr('info.quan_tri_vien_duyet_nguoi_ban'),
        ],
      },
      {
        heading: tr('info.dat_hang_va_giao_hang'),
        items: [
          tr('info.gio_co_hang_cua_nhieu_shop'),
          tr('info.shop_phai_xac_nhan_don_trong'),
          tr('info.viec_van_chuyen_hien_dung_hang'),
        ],
      },
      {
        heading: tr('info.thanh_toan'),
        items: [
          tr('info.ho_tro_thanh_toan_khi_nhan'),
          tr('info.don_thanh_toan_truc_tuyen_giu'),
        ],
      },
      {
        heading: tr('info.phi_va_tien_cua_nguoi_ban'),
        items: [
          tr('info.san_thu_phi_5_tren_tien'),
          tr('info.doanh_thu_da_tru_phi_san'),
          tr('info.lenh_rut_tien_do_quan_tri'),
        ],
      },
      {
        heading: tr('info.tra_hang_va_khieu_nai'),
        items: [
          tr('info.nguoi_mua_gui_yeu_cau_tra'),
          tr('info.shop_phan_hoi_trong_48_gio'),
        ],
      },
      {
        id: 'cam-ket',
        heading: tr('info.cam_ket_khi_mua_hang_thu'),
        items: [
          tr('info.dong_kiem_voi_don_thanh_toan'),
          tr('info.doi_size_mien_phi_trong_7'),
          tr('info.do_da_va_giay_thu_cong'),
          tr('info.dong_ho_bao_hanh_bo_may'),
          tr('info.bao_hanh_va_doi_tra_cu'),
        ],
      },
      {
        heading: tr('info.hanh_vi_bi_cam'),
        items: [
          tr('info.dang_san_pham_cam_kinh_doanh'),
          tr('info.nguoi_ban_tu_mua_hang_cua'),
          tr('info.gian_lan_danh_gia_lam_dung'),
        ],
      },
    ],
  },
  'dieu-khoan': {
    title: tr('info.dieu_khoan_su_dung'),
    lead: tr('info.khi_tao_tai_khoan_hoac_dat'),
    sections: [
      {
        heading: tr('info.tai_khoan'),
        items: [
          tr('info.ban_chiu_trach_nhiem_giu_bi'),
          tr('info.dang_nhap_sai_nhieu_lan_lien'),
        ],
      },
      {
        heading: tr('info.noi_dung_ban_dang'),
        items: [
          tr('info.danh_gia_tin_nhan_anh_minh'),
          tr('info.san_co_quyen_an_noi_dung'),
        ],
      },
      {
        heading: tr('info.tro_ly_ai'),
        items: [
          tr('info.cau_tra_loi_cua_tro_ly'),
          tr('info.moi_tai_khoan_dung_toi_da'),
        ],
      },
      {
        heading: tr('info.gioi_han_trach_nhiem'),
        items: [
          tr('info.vendaria_la_san_pham_khoa_luan'),
        ],
      },
    ],
  },
  'chinh-sach-bao-mat': {
    title: tr('info.chinh_sach_bao_mat'),
    lead: tr('info.chinh_sach_nay_noi_ro_vendaria'),
    sections: [
      {
        heading: tr('info.du_lieu_thu_thap'),
        items: [
          tr('info.tai_khoan_ho_ten_email_so'),
          tr('info.giao_hang_ten_nguoi_nhan_so'),
          tr('info.nguoi_ban_ten_shop_dia_chi'),
          tr('info.hoat_dong_don_hang_danh_gia'),
        ],
      },
      {
        heading: tr('info.muc_dich_su_dung'),
        items: [
          tr('info.xu_ly_don_hang_giao_hang'),
          tr('info.gui_email_otp_xac_nhan_don'),
          tr('info.thong_ke_cho_nguoi_ban_o'),
        ],
      },
      {
        heading: tr('info.bao_ve_du_lieu'),
        items: [
          tr('info.mat_khau_duoc_bam_khong_luu'),
          tr('info.truoc_khi_gui_noi_dung_cho'),
          tr('info.trang_xac_minh_nhan_van_don'),
          tr('info.thao_tac_quan_trong_cua_nguoi'),
        ],
      },
      {
        heading: tr('info.quyen_cua_ban'),
        items: [
          tr('info.xem_va_sua_thong_tin_ca'),
          tr('info.yeu_cau_khoa_hoac_xoa_tai'),
        ],
      },
    ],
  },
};

export function PolicyPage() {
  const { pathname, hash } = useLocation();
  const slug = pathname.split('/').filter(Boolean).pop() ?? '';
  const policy = POLICIES[slug] ?? POLICIES['quy-che'];
  // Liên kết từ trang sản phẩm tới một mục cụ thể (vd. #cam-ket)
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [pathname, hash]);
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <nav className="mb-6 flex flex-wrap gap-2 text-sm" aria-label={tr('info.chinh_sach_cua_san')}>
        {Object.entries(POLICIES).map(([key, p]) => (
          <Link
            key={key}
            to={`/chinh-sach/${key}`}
            className={
              key === slug
                ? 'rounded-full bg-accent px-3 py-1 font-semibold text-white'
                : 'rounded-full border border-line bg-white px-3 py-1 text-ink-soft hover:border-accent hover:text-accent'
            }
          >
            {p.title}
          </Link>
        ))}
      </nav>
      <h1 className="page-title">{policy.title}</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{policy.lead}</p>
      {policy.sections.map((s) => (
        <section key={s.heading} id={s.id} className="mt-8 scroll-mt-28">
          <h2 className="text-lg font-bold text-ink">{s.heading}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-ink">
            {s.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
