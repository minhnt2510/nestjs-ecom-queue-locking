import type { RoleName } from '@/features/auth/constants/roles';
import { tr } from '@/lib/i18n';

/** Ba cổng đăng nhập: cùng một API đăng nhập, khác nhau ở giao diện, quyền được vào và trang đích. */
export type Portal = 'buyer' | 'seller' | 'admin';

export interface PortalConfig {
  /** Đường dẫn trang đăng nhập của cổng */
  loginPath: string;
  /** Trang mặc định sau khi đăng nhập */
  home: string;
  /** Vai được phép vào cổng này */
  roles: RoleName[];
  label: string;
  title: string;
  lede: string;
  statement: string;
  deniedMessage: string;
}

export const PORTALS: Record<Portal, PortalConfig> = {
  buyer: {
    loginPath: '/login',
    home: '/',
    roles: ['BUYER', 'SELLER', 'ADMIN'],
    label: tr('auth.nguoi_mua'),
    title: tr('auth.dang_nhap_mua_sam'),
    lede: tr('auth.mua_sam_tu_nhieu_shop_trong'),
    statement: tr('auth.mua_sam_tu_nhung_shop_duoc'),
    deniedMessage: tr('auth.tai_khoan_khong_duoc_phep_dang'),
  },
  seller: {
    loginPath: '/seller/login',
    home: '/seller',
    roles: ['SELLER', 'ADMIN'],
    label: tr('auth.kenh_nguoi_ban'),
    title: tr('auth.kenh_nguoi_ban'),
    lede: tr('auth.quan_ly_san_pham_ton_kho'),
    statement: tr('auth.mo_shop_ban_hang_nhan_tien'),
    deniedMessage: tr('auth.tai_khoan_nay_chua_phai_nguoi'),
  },
  admin: {
    loginPath: '/admin/login',
    home: '/admin',
    roles: ['ADMIN'],
    label: tr('auth.quan_tri'),
    title: tr('auth.quan_tri_he_thong'),
    lede: tr('auth.danh_cho_quan_tri_vien_duyet'),
    statement: tr('auth.van_hanh_san_minh_bach_an'),
    deniedMessage: tr('auth.tai_khoan_nay_khong_co_quyen'),
  },
};

/** Cổng tương ứng với một đường dẫn (dùng khi chưa đăng nhập mà vào trang cần quyền). */
export function portalOfPath(pathname: string): Portal {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/seller')) return 'seller';
  return 'buyer';
}
