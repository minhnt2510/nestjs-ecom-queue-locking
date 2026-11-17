/**
 * 34 tỉnh/thành theo sắp xếp hành chính 2025 — cùng mã với bảng AdminArea của backend (`GET /areas`).
 * Toạ độ là trung tâm hành chính của tỉnh: dùng đặt ghim khi chưa geocode được địa chỉ chi tiết.
 */
export type Region = 'NORTH' | 'CENTRAL' | 'SOUTH';

/** Cùng cách chia vùng với bảng phí ship của backend (shipping.tariff.ts). */
export type Zone = 'SAME_PROVINCE' | 'SAME_REGION' | 'NEAR_REGION' | 'CROSS_REGION';

export interface VnProvince {
  code: string;
  name: string;
  region: Region;
  lat: number;
  lng: number;
  /** Tỉnh cũ đã sáp nhập, thành phố trung tâm, cách viết khác — để nhận diện địa chỉ gõ tay */
  aliases?: string[];
}

export const VN_PROVINCES: readonly VnProvince[] = [
  { code: 'TUYEN_QUANG', name: 'Tuyên Quang', region: 'NORTH', lat: 21.8236, lng: 105.214, aliases: ['Hà Giang'] },
  { code: 'CAO_BANG', name: 'Cao Bằng', region: 'NORTH', lat: 22.6657, lng: 106.2577 },
  { code: 'LAI_CHAU', name: 'Lai Châu', region: 'NORTH', lat: 22.3964, lng: 103.4582 },
  { code: 'LAO_CAI', name: 'Lào Cai', region: 'NORTH', lat: 21.7168, lng: 104.8986, aliases: ['Yên Bái'] },
  { code: 'THAI_NGUYEN', name: 'Thái Nguyên', region: 'NORTH', lat: 21.5942, lng: 105.8482, aliases: ['Bắc Kạn'] },
  { code: 'DIEN_BIEN', name: 'Điện Biên', region: 'NORTH', lat: 21.386, lng: 103.023 },
  { code: 'LANG_SON', name: 'Lạng Sơn', region: 'NORTH', lat: 21.8537, lng: 106.7615 },
  { code: 'SON_LA', name: 'Sơn La', region: 'NORTH', lat: 21.3256, lng: 103.9188 },
  { code: 'PHU_THO', name: 'Phú Thọ', region: 'NORTH', lat: 21.3227, lng: 105.4019, aliases: ['Vĩnh Phúc', 'Hòa Bình', 'Hoà Bình', 'Việt Trì'] },
  { code: 'HA_NOI', name: 'Hà Nội', region: 'NORTH', lat: 21.0285, lng: 105.8542, aliases: ['Hanoi'] },
  { code: 'HAI_PHONG', name: 'Hải Phòng', region: 'NORTH', lat: 20.8449, lng: 106.6881, aliases: ['Hải Dương'] },
  { code: 'BAC_NINH', name: 'Bắc Ninh', region: 'NORTH', lat: 21.2731, lng: 106.1946, aliases: ['Bắc Giang'] },
  { code: 'QUANG_NINH', name: 'Quảng Ninh', region: 'NORTH', lat: 20.9599, lng: 107.0425, aliases: ['Hạ Long'] },
  { code: 'HUNG_YEN', name: 'Hưng Yên', region: 'NORTH', lat: 20.6464, lng: 106.0511, aliases: ['Thái Bình'] },
  { code: 'NINH_BINH', name: 'Ninh Bình', region: 'NORTH', lat: 20.2506, lng: 105.9745, aliases: ['Nam Định', 'Hà Nam'] },
  { code: 'THANH_HOA', name: 'Thanh Hóa', region: 'CENTRAL', lat: 19.8067, lng: 105.7852, aliases: ['Thanh Hoá'] },
  { code: 'NGHE_AN', name: 'Nghệ An', region: 'CENTRAL', lat: 18.6796, lng: 105.6813, aliases: ['Vinh'] },
  { code: 'HA_TINH', name: 'Hà Tĩnh', region: 'CENTRAL', lat: 18.3428, lng: 105.9057 },
  { code: 'QUANG_TRI', name: 'Quảng Trị', region: 'CENTRAL', lat: 17.4689, lng: 106.6223, aliases: ['Quảng Bình', 'Đồng Hới'] },
  { code: 'HUE', name: 'Huế', region: 'CENTRAL', lat: 16.4637, lng: 107.5909, aliases: ['Thừa Thiên Huế'] },
  { code: 'DA_NANG', name: 'Đà Nẵng', region: 'CENTRAL', lat: 16.0544, lng: 108.2022, aliases: ['Quảng Nam', 'Hội An'] },
  { code: 'QUANG_NGAI', name: 'Quảng Ngãi', region: 'CENTRAL', lat: 15.1214, lng: 108.8044, aliases: ['Kon Tum'] },
  { code: 'GIA_LAI', name: 'Gia Lai', region: 'CENTRAL', lat: 13.783, lng: 109.2197, aliases: ['Bình Định', 'Quy Nhơn', 'Pleiku'] },
  { code: 'DAK_LAK', name: 'Đắk Lắk', region: 'CENTRAL', lat: 12.6667, lng: 108.05, aliases: ['Đăk Lăk', 'Phú Yên', 'Buôn Ma Thuột'] },
  { code: 'KHANH_HOA', name: 'Khánh Hòa', region: 'CENTRAL', lat: 12.2388, lng: 109.1967, aliases: ['Khánh Hoà', 'Ninh Thuận', 'Nha Trang'] },
  { code: 'LAM_DONG', name: 'Lâm Đồng', region: 'CENTRAL', lat: 11.9404, lng: 108.4583, aliases: ['Đà Lạt', 'Bảo Lộc', 'Đắk Nông', 'Bình Thuận'] },
  { code: 'DONG_NAI', name: 'Đồng Nai', region: 'SOUTH', lat: 10.9574, lng: 106.8427, aliases: ['Bình Phước', 'Biên Hòa', 'Biên Hoà'] },
  { code: 'TAY_NINH', name: 'Tây Ninh', region: 'SOUTH', lat: 10.5359, lng: 106.4137, aliases: ['Long An'] },
  { code: 'HO_CHI_MINH', name: 'TP. Hồ Chí Minh', region: 'SOUTH', lat: 10.7769, lng: 106.7009, aliases: ['Hồ Chí Minh', 'Sài Gòn', 'Saigon', 'HCM', 'Bình Dương', 'Vũng Tàu'] },
  { code: 'DONG_THAP', name: 'Đồng Tháp', region: 'SOUTH', lat: 10.36, lng: 106.36, aliases: ['Tiền Giang', 'Mỹ Tho'] },
  { code: 'AN_GIANG', name: 'An Giang', region: 'SOUTH', lat: 10.0125, lng: 105.0809, aliases: ['Kiên Giang', 'Rạch Giá'] },
  { code: 'VINH_LONG', name: 'Vĩnh Long', region: 'SOUTH', lat: 10.2397, lng: 105.9572, aliases: ['Bến Tre', 'Trà Vinh'] },
  { code: 'CAN_THO', name: 'Cần Thơ', region: 'SOUTH', lat: 10.0452, lng: 105.7469, aliases: ['Sóc Trăng', 'Hậu Giang'] },
  { code: 'CA_MAU', name: 'Cà Mau', region: 'SOUTH', lat: 9.1769, lng: 105.1524, aliases: ['Bạc Liêu'] },
];

const BY_CODE = new Map(VN_PROVINCES.map((p) => [p.code, p]));

export function provinceByCode(code?: string | null): VnProvince | undefined {
  return code ? BY_CODE.get(code) : undefined;
}

/** Dấu thanh/dấu mũ sau khi tách NFD nằm trong khối Combining Diacritical Marks (U+0300–U+036F). */
const isCombiningMark = (ch: string) => {
  const code = ch.codePointAt(0) ?? 0;
  return code >= 0x300 && code <= 0x36f;
};

/** Chữ thường, bỏ dấu tiếng Việt, chỉ giữ chữ-số (các ký tự khác thành một khoảng trắng). */
function fold(text: string): string {
  return Array.from(text.toLowerCase().normalize('NFD'))
    .filter((ch) => !isCombiningMark(ch))
    .join('')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const NEEDLES = VN_PROVINCES.flatMap((province) =>
  [province.name, ...(province.aliases ?? [])].map((n) => ({
    province,
    needle: ` ${fold(n).replace(/^tp /, '')} `,
  })),
);

/** Tỉnh/thành nhắc tới cuối cùng trong địa chỉ (địa chỉ Việt Nam ghi tỉnh ở cuối); gõ có dấu hay không đều được. */
export function findProvinceInText(text?: string | null): VnProvince | undefined {
  if (!text) return undefined;
  const haystack = ` ${fold(text)} `;
  let best: { province: VnProvince; at: number } | undefined;
  for (const { province, needle } of NEEDLES) {
    const at = haystack.lastIndexOf(needle);
    if (at >= 0 && (!best || at > best.at)) best = { province, at };
  }
  return best?.province;
}

/** Có số nhà hoặc từ chỉ đơn vị/địa điểm (đường, phường, xã, thôn, quận, chung cư…) — đủ để Google tìm được. */
const STREET_HINT =
  /(^| )(\d+[a-z]?|so|duong|pho|ngo|ngach|hem|kiet|phuong|xa|thon|ap|ban|to|khu|kdt|quan|huyen|thi xa|thi tran|tp|thanh pho|chung cu|toa|tang|lo|block|street|road|ward|district)( |$)/;

/** Địa chỉ gõ tay trông như địa chỉ thật (không phải chuỗi gõ thử kiểu "abc", "xzczxcx"). */
export function isLikelyStreetAddress(text?: string | null): boolean {
  return !!text && STREET_HINT.test(fold(text));
}

export function zoneBetween(from?: VnProvince, to?: VnProvince): Zone {
  // Không rõ một đầu → coi như liên miền (giống backend: không thu thiếu, ước tính chậm nhất)
  if (!from || !to) return 'CROSS_REGION';
  if (from.code === to.code) return 'SAME_PROVINCE';
  if (from.region === to.region) return 'SAME_REGION';
  const northSouth =
    (from.region === 'NORTH' && to.region === 'SOUTH') || (from.region === 'SOUTH' && to.region === 'NORTH');
  return northSouth ? 'CROSS_REGION' : 'NEAR_REGION';
}

export const ZONE_LABEL: Record<Zone, string> = {
  SAME_PROVINCE: 'Nội tỉnh',
  SAME_REGION: 'Nội miền',
  NEAR_REGION: 'Cận miền',
  CROSS_REGION: 'Liên miền',
};
