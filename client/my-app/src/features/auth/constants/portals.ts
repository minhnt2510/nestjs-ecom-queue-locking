import type { RoleName } from '@/features/auth/constants/roles';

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
    label: 'Người mua',
    title: 'Đăng nhập mua sắm',
    lede: 'Mua sắm từ nhiều shop trong một giỏ hàng, thanh toán VNPAY / VietQR / COD và theo dõi đơn hàng.',
    statement: 'Mua sắm từ những shop được tuyển chọn.',
    deniedMessage: 'Tài khoản không được phép đăng nhập.',
  },
  seller: {
    loginPath: '/seller/login',
    home: '/seller',
    roles: ['SELLER', 'ADMIN'],
    label: 'Kênh người bán',
    title: 'Kênh người bán',
    lede: 'Quản lý sản phẩm, tồn kho, đơn hàng, khuyến mãi và doanh thu của shop.',
    statement: 'Mở shop, bán hàng, nhận tiền về ví.',
    deniedMessage: 'Tài khoản này chưa phải người bán. Hãy đăng ký mở shop trước.',
  },
  admin: {
    loginPath: '/admin/login',
    home: '/admin',
    roles: ['ADMIN'],
    label: 'Quản trị',
    title: 'Quản trị hệ thống',
    lede: 'Dành cho quản trị viên: duyệt shop và sản phẩm, chiến dịch, đối soát, khiếu nại và rút tiền.',
    statement: 'Vận hành sàn minh bạch, an toàn.',
    deniedMessage: 'Tài khoản này không có quyền quản trị.',
  },
};

/** Cổng tương ứng với một đường dẫn (dùng khi chưa đăng nhập mà vào trang cần quyền). */
export function portalOfPath(pathname: string): Portal {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/seller')) return 'seller';
  return 'buyer';
}
