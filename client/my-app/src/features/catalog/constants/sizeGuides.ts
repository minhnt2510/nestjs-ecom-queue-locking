import { tr } from '@/lib/i18n';
/** Bảng quy đổi kích cỡ theo loại sản phẩm và cách chọn bảng cho một phân loại (dùng ở trang sản phẩm). */
export type SizeGuideKind = 'shoes' | 'womens' | 'mens' | 'trousers' | 'bracelet' | 'ring';

const CATEGORY = { FASHION: 42, TEE: 47, TROUSER: 48, SHIRT: 49 } as const;

/** Bảng nào hợp với phân loại này; null = phân loại không phải kích cỡ cơ thể (màu, dung tích, khăn, cà vạt...). */
export function sizeGuideKind(variantName: string, categoryId?: number, productName = ''): SizeGuideKind | null {
  const v = variantName.toLocaleLowerCase('vi');
  const name = productName.toLocaleLowerCase('vi');
  if (v.includes('cỡ giày')) return 'shoes';
  if (v.includes('vòng eo')) return 'trousers';
  if (v.includes('cỡ vòng tay')) return 'bracelet';
  if (v.includes('ni nhẫn')) return 'ring';
  if (!v.includes('kích cỡ') && !v.includes('size')) return null;
  if (name.includes('khăn') || name.includes('cà vạt')) return null;
  if (categoryId === CATEGORY.TROUSER) return 'trousers';
  if (categoryId === CATEGORY.FASHION) return 'womens';
  if (categoryId === CATEGORY.TEE || categoryId === CATEGORY.SHIRT) return 'mens';
  return null;
}

export interface SizeChart {
  title: string;
  head: string[];
  rows: string[][];
  howTo: string[];
  tips: string[];
}

export const SIZE_CHARTS: Record<SizeGuideKind, SizeChart> = {
  shoes: {
    title: tr('catalog.giay_da_co_eu'),
    head: ['EU', 'UK', 'US', tr('catalog.dai_ban_chan')],
    rows: [
      ['39', '6', '7', '24,3 – 24,7 cm'],
      ['40', '6,5', '7,5', '24,8 – 25,3 cm'],
      ['41', '7,5', '8,5', '25,4 – 25,9 cm'],
      ['42', '8', '9', '26,0 – 26,5 cm'],
      ['43', '9', '10', '26,6 – 27,1 cm'],
    ],
    howTo: [
      tr('catalog.dung_thang_tren_to_giay_danh'),
      tr('catalog.do_vao_buoi_chieu_luc_ban'),
    ],
    tips: [
      tr('catalog.phom_oxford_va_derby_cua_xuong'),
      tr('catalog.giay_da_moi_hoi_chat_se'),
    ],
  },
  womens: {
    title: tr('catalog.thoi_trang_nu'),
    head: ['Size', tr('catalog.can_nang'), tr('catalog.chieu_cao'), tr('catalog.nguc'), 'Eo', tr('catalog.mong')],
    rows: [
      ['S', '42 – 49 kg', '150 – 158 cm', '80 – 84', '62 – 66', '86 – 90'],
      ['M', '50 – 56 kg', '155 – 163 cm', '84 – 88', '66 – 70', '90 – 94'],
      ['L', '57 – 64 kg', '160 – 168 cm', '88 – 93', '70 – 75', '94 – 99'],
      ['XL', '65 – 72 kg', '163 – 170 cm', '93 – 98', '75 – 80', '99 – 104'],
    ],
    howTo: [
      tr('catalog.nguc_do_vong_quanh_cho_no'),
      tr('catalog.do_sat_nguoi_nhung_khong_siet'),
    ],
    tips: [tr('catalog.lua_it_co_gian_so_do'), tr('catalog.dam_om_hoac_cat_xeo_bias')],
  },
  mens: {
    title: tr('catalog.ao_nam_so_mi_ao_thun'),
    head: ['Size', tr('catalog.co_ao_so_mi'), tr('catalog.can_nang'), tr('catalog.chieu_cao'), tr('catalog.vong_nguc')],
    rows: [
      ['S', '38 cm', '55 – 62 kg', '162 – 168 cm', '88 – 92 cm'],
      ['M', '39 cm', '63 – 69 kg', '168 – 173 cm', '92 – 98 cm'],
      ['L', '40 cm', '70 – 77 kg', '172 – 178 cm', '98 – 104 cm'],
      ['XL', '41 cm', '78 – 85 kg', '176 – 183 cm', '104 – 110 cm'],
    ],
    howTo: [tr('catalog.co_ao_do_vong_quanh_chan'), tr('catalog.nguc_do_vong_quanh_cho_no_2')],
    tips: [tr('catalog.so_mi_ghi_size_39_m'), tr('catalog.thich_mac_rong_hoac_ao_phom')],
  },
  trousers: {
    title: tr('catalog.quan_tay_quan_jeans'),
    head: ['Size', tr('catalog.size_chu'), tr('catalog.vong_eo'), tr('catalog.vong_mong'), tr('catalog.can_nang_goi_y')],
    rows: [
      ['29', 'S', '74 – 76 cm', '90 – 93 cm', '58 – 64 kg'],
      ['30', 'M', '77 – 79 cm', '93 – 96 cm', '64 – 70 kg'],
      ['31', 'L', '80 – 82 cm', '96 – 99 cm', '70 – 75 kg'],
      ['32', 'XL', '83 – 86 cm', '99 – 102 cm', '75 – 80 kg'],
    ],
    howTo: [tr('catalog.vong_eo_do_ngang_ron_quan'), tr('catalog.vong_mong_do_quanh_cho_no')],
    tips: [tr('catalog.gau_quan_chua_san_4_cm'), tr('catalog.vong_eo_nam_giua_hai_size')],
  },
  bracelet: {
    title: tr('catalog.vong_tay_bac'),
    head: ['Size', tr('catalog.chu_vi_co_tay'), tr('catalog.chu_vi_vong')],
    rows: [
      ['S', '14 – 15 cm', '16 cm'],
      ['M', '15 – 16 cm', '17 cm'],
      ['L', '16 – 17,5 cm', '18,5 cm'],
    ],
    howTo: [tr('catalog.quan_mot_soi_chi_hoac_thuoc')],
    tips: [tr('catalog.thich_deo_long_chon_tang_1')],
  },
  ring: {
    title: tr('catalog.nhan_bac'),
    head: ['Ni', 'Chu vi trong', tr('catalog.duong_kinh_trong')],
    rows: [
      ['10', '50 mm', '15,9 mm'],
      ['12', '52 mm', '16,5 mm'],
      ['14', '54 mm', '17,2 mm'],
      ['16', '56 mm', '17,8 mm'],
      ['18', '58 mm', '18,5 mm'],
      ['20', '60 mm', '19,1 mm'],
    ],
    howTo: [tr('catalog.quan_soi_chi_quanh_chan_ngon'), tr('catalog.hoac_do_duong_kinh_trong_cua')],
    tips: [tr('catalog.do_vao_cuoi_ngay_khi_ngon'), tr('catalog.nhan_cap_co_the_ghi_ni')],
  },
};
