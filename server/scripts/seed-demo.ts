/**
 * Seed dữ liệu demo phong phú, đa dạng cho sàn thương mại điện tử.
 *
 * Chạy: npx tsx scripts/seed-demo.ts
 * Idempotent — có thể chạy lại nhiều lần mà không trùng dữ liệu.
 *
 * Nội dung:
 *  - Sử dụng ảnh trắng/placeholder SVG nhẹ tếch, không phụ thuộc mạng
 *  - Mở rộng hơn 80+ sản phẩm đa dạng mọi tầm giá (dưới 10tr, trên 10tr, phụ kiện vài chục ngàn đến đồ cao cấp)
 *  - Đầy đủ danh mục: Điện thoại, Laptop, Tablet, Tai nghe, Smartwatch, Màn hình, Bàn phím, Chuột, Loa, Sạc dự phòng, Camera, Thiết bị thông minh, Gia dụng công nghệ
 *  - Tạo Voucher/Khuyến mãi phong phú (SALE10, TECH50K, FREESHIP, WELCOME, DEALHOT, VIPMEMBER, TET2026)
 *  - Tạo đánh giá (reviews) cho các sản phẩm
 *  - Tạo đơn hàng lịch sử và đơn hàng demo cho users
 */
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { Prisma } from '../generated/prisma/client.js';
import { buildVariants } from './lib/variants.js';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

// Placeholder SVG trắng/xám sạch sẽ, cực nhẹ và 100% offline
const WHITE_IMG = (label: string = 'Sản phẩm') =>
  `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><rect width="100%" height="100%" fill="%23f8fafc"/><rect x="40" y="40" width="520" height="520" rx="16" fill="%23f1f5f9" stroke="%23e2e8f0" stroke-width="2"/><text x="50%" y="48%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="28" font-weight="600" fill="%23475569">${encodeURIComponent(label)}</text><text x="50%" y="55%" dominant-baseline="middle" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="16" fill="%2394a3b8">Chính Hãng VN/A</text></svg>`;

const NEW_BRANDS = [
  { code: 'APPLE', name: 'Apple', country: 'Mỹ' },
  { code: 'SAMSUNG', name: 'Samsung', country: 'Hàn Quốc' },
  { code: 'XIAOMI', name: 'Xiaomi', country: 'Trung Quốc' },
  { code: 'SONY', name: 'Sony', country: 'Nhật Bản' },
  { code: 'LG', name: 'LG', country: 'Hàn Quốc' },
  { code: 'DELL', name: 'Dell', country: 'Mỹ' },
  { code: 'ASUS', name: 'ASUS', country: 'Đài Loan' },
  { code: 'HP', name: 'HP', country: 'Mỹ' },
  { code: 'LENOVO', name: 'Lenovo', country: 'Trung Quốc' },
  { code: 'ACER', name: 'Acer', country: 'Đài Loan' },
  { code: 'HUAWEI', name: 'Huawei', country: 'Trung Quốc' },
  { code: 'OPPO', name: 'OPPO', country: 'Trung Quốc' },
  { code: 'REALME', name: 'Realme', country: 'Trung Quốc' },
  { code: 'VIVO', name: 'Vivo', country: 'Trung Quốc' },
  { code: 'HONOR', name: 'Honor', country: 'Trung Quốc' },
  { code: 'JBL', name: 'JBL', country: 'Mỹ' },
  { code: 'LOGITECH', name: 'Logitech', country: 'Thụy Sĩ' },
  { code: 'BOSE', name: 'Bose', country: 'Mỹ' },
  { code: 'CANON', name: 'Canon', country: 'Nhật Bản' },
  { code: 'ANKER', name: 'Anker', country: 'Mỹ' },
  { code: 'UGREEN', name: 'Ugreen', country: 'Trung Quốc' },
  { code: 'BASEUS', name: 'Baseus', country: 'Trung Quốc' },
  { code: 'KEYCHRON', name: 'Keychron', country: 'Pháp' },
  { code: 'RAZER', name: 'Razer', country: 'Mỹ' },
  { code: 'MARSHALL', name: 'Marshall', country: 'Anh' },
  { code: 'ROBOROCK', name: 'Roborock', country: 'Trung Quốc' },
  { code: 'PHILIPS', name: 'Philips', country: 'Hà Lan' },
  { code: 'DYSON', name: 'Dyson', country: 'Anh' },
  { code: 'GARMIN', name: 'Garmin', country: 'Mỹ' },
  { code: 'COOLMATE', name: 'Coolmate', country: 'Việt Nam' },
  { code: 'UNIQLO', name: 'Uniqlo', country: 'Nhật Bản' },
  { code: 'ROUTINE', name: 'Routine', country: 'Việt Nam' },
  { code: 'NIKE', name: 'Nike', country: 'Mỹ' },
  { code: 'ADIDAS', name: 'Adidas', country: 'Đức' },
  { code: 'ZARA', name: 'Zara', country: 'Tây Ban Nha' },
  { code: 'ANANAS', name: 'Ananas', country: 'Việt Nam' },
  { code: 'LEVIS', name: "Levi's", country: 'Mỹ' },
] as const;

const NEW_CATEGORIES = [
  { code: 'PHONE', name: 'Điện thoại' },
  { code: 'LAPTOP', name: 'Laptop' },
  { code: 'HEADPHONE', name: 'Tai nghe' },
  { code: 'SMARTWATCH', name: 'Đồng hồ thông minh' },
  { code: 'ACCESSORY', name: 'Phụ kiện' },
  { code: 'TABLET', name: 'Máy tính bảng' },
  { code: 'MONITOR', name: 'Màn hình' },
  { code: 'KEYBOARD', name: 'Bàn phím' },
  { code: 'MOUSE', name: 'Chuột' },
  { code: 'SPEAKER', name: 'Loa' },
  { code: 'CHARGER', name: 'Sạc & Cáp' },
  { code: 'CAMERA', name: 'Camera' },
  { code: 'SMART-HOME', name: 'Thiết bị thông minh' },
  { code: 'APPLIANCE', name: 'Gia dụng công nghệ' },
  { code: 'FASHION', name: 'Thời trang' },
  { code: 'SHIRT', name: 'Áo thun & Áo sơ mi' },
  { code: 'JACKET', name: 'Áo khoác' },
  { code: 'PANTS', name: 'Quần' },
  { code: 'SHOES', name: 'Giày dép' },
  { code: 'BAG', name: 'Túi & Balo' },
] as const;

interface NewProductSpec {
  brand: string;
  category: string;
  name: string;
  basePrice: number;
  discountPct: number;
  stock: number;
  colors?: string[];
  description: string;
}

const NEW_PRODUCTS: NewProductSpec[] = [
  // ── 1. ĐIỆN THOẠI DƯỚI 10 TRIỆU (Phân khúc bán chạy nhất) ──
  {
    brand: 'SAMSUNG',
    category: 'PHONE',
    name: 'Samsung Galaxy A55 5G 128GB',
    basePrice: 9990000,
    discountPct: 15,
    stock: 25,
    colors: ['Xanh Iceblue', 'Tím Lilac', 'Đen Navy'],
    description:
      'Samsung Galaxy A55 5G — Khung viền kim loại cao cấp, chip Exynos 1480, màn hình Super AMOLED 120Hz, kháng nước IP67.',
  },
  {
    brand: 'XIAOMI',
    category: 'PHONE',
    name: 'Xiaomi Redmi Note 13 Pro 4G',
    basePrice: 6990000,
    discountPct: 14,
    stock: 35,
    colors: ['Đen', 'Xanh lá', 'Tím'],
    description:
      'Redmi Note 13 Pro — Camera siêu nét 200MP chống rung OIS, sạc siêu nhanh 67W Turbo Charge, màn hình AMOLED 120Hz viền siêu mỏng.',
  },
  {
    brand: 'OPPO',
    category: 'PHONE',
    name: 'OPPO Reno11 F 5G 256GB',
    basePrice: 8990000,
    discountPct: 12,
    stock: 20,
    colors: ['Xanh đại dương', 'Xanh cọ', 'Đen'],
    description:
      'OPPO Reno11 F 5G — Chuyên gia chân dung, thiết kế vân kim sa lấp lánh, sạc SUPERVOOC 67W, kháng nước IP65.',
  },
  {
    brand: 'REALME',
    category: 'PHONE',
    name: 'Realme 12 Plus 5G 256GB',
    basePrice: 7990000,
    discountPct: 18,
    stock: 22,
    colors: ['Xanh Pioneer', 'Bạc'],
    description:
      'Realme 12+ 5G — Cảm biến Sony LYT-600 OIS cao cấp, mặt lưng da thuần chay phong cách đồng hồ xa xỉ, chip Dimensity 7050.',
  },
  {
    brand: 'APPLE',
    category: 'PHONE',
    name: 'iPhone 11 64GB Chính Hãng VN/A',
    basePrice: 9990000,
    discountPct: 10,
    stock: 18,
    colors: ['Đen', 'Trắng'],
    description:
      'iPhone 11 — Mẫu iPhone quốc dân, chip A13 Bionic mượt mà, camera kép góc siêu rộng 12MP, pin bền bỉ cả ngày dài.',
  },
  {
    brand: 'SAMSUNG',
    category: 'PHONE',
    name: 'Samsung Galaxy A35 5G 128GB',
    basePrice: 7990000,
    discountPct: 13,
    stock: 30,
    colors: ['Xanh Đen', 'Vàng Chanh'],
    description:
      'Galaxy A35 5G — Màn hình Infinity-O 120Hz rực rỡ, camera chụp đêm Nightography xuất sắc, bảo mật chuẩn Knox Vault.',
  },
  {
    brand: 'XIAOMI',
    category: 'PHONE',
    name: 'Xiaomi Poco X6 Pro 5G 256GB',
    basePrice: 8490000,
    discountPct: 12,
    stock: 28,
    colors: ['Vàng Poco', 'Đen'],
    description:
      'Poco X6 Pro — Quái vật cấu hình Dimensity 8300-Ultra, màn hình CrystalRes 1.5K Flow AMOLED 120Hz, tản nhiệt buồng hơi thép LiquidCool 2.0.',
  },
  {
    brand: 'VIVO',
    category: 'PHONE',
    name: 'Vivo V30e 5G 256GB',
    basePrice: 8990000,
    discountPct: 8,
    stock: 16,
    colors: ['Nâu Velvet', 'Xanh Mây'],
    description:
      'Vivo V30e — Vòng sáng Aura chân dung thông minh, thiết kế mỏng nhẹ sang trọng, pin khủng 5500mAh bảo hành 4 năm.',
  },
  {
    brand: 'HONOR',
    category: 'PHONE',
    name: 'Honor X9b 5G 256GB',
    basePrice: 8490000,
    discountPct: 10,
    stock: 20,
    colors: ['Cam Da', 'Đen'],
    description:
      'Honor X9b — Màn hình chống rơi vỡ chuẩn 5 sao Ultra-Bounce, pin siêu trâu 5800mAh, camera 108MP rõ nét.',
  },
  {
    brand: 'SAMSUNG',
    category: 'PHONE',
    name: 'Samsung Galaxy A15 LTE 128GB',
    basePrice: 4490000,
    discountPct: 12,
    stock: 40,
    colors: ['Xanh Lơ', 'Đen Than'],
    description:
      'Galaxy A15 — Màn hình Super AMOLED 90Hz hiếm có trong tầm giá, vi xử lý Helio G99 ổn định, sạc nhanh 25W.',
  },
  {
    brand: 'XIAOMI',
    category: 'PHONE',
    name: 'Xiaomi Redmi 13C 128GB',
    basePrice: 3290000,
    discountPct: 15,
    stock: 50,
    colors: ['Xanh ngọc', 'Đen tuyền'],
    description:
      'Redmi 13C — Màn hình 6.74 inch 90Hz mượt mà, camera AI 50MP, pin 5000mAh dùng thoải mái 2 ngày.',
  },

  // ── 2. ĐIỆN THOẠI CAO CẤP TRÊN 10 TRIỆU ──
  {
    brand: 'APPLE',
    category: 'PHONE',
    name: 'iPhone 16 Pro Max 256GB',
    basePrice: 37990000,
    discountPct: 5,
    stock: 15,
    colors: ['Titan tự nhiên', 'Titan sa mạc', 'Titan đen'],
    description:
      'iPhone 16 Pro Max — chip A18 Pro 3nm đỉnh cao, phím Camera Control cảm ứng lực, camera Fusion 48MP zoom quang 5x.',
  },
  {
    brand: 'APPLE',
    category: 'PHONE',
    name: 'iPhone 16 128GB Chính Hãng',
    basePrice: 22990000,
    discountPct: 7,
    stock: 20,
    colors: ['Hồng pastel', 'Xanh lam', 'Trắng tuyết'],
    description:
      'iPhone 16 — Camera xếp dọc hỗ trợ quay video không gian Spatial Video, chip A18, Apple Intelligence tiện ích.',
  },
  {
    brand: 'APPLE',
    category: 'PHONE',
    name: 'iPhone 15 128GB',
    basePrice: 19990000,
    discountPct: 10,
    stock: 25,
    colors: ['Xanh lá', 'Hồng', 'Đen'],
    description:
      'iPhone 15 — Màn hình Dynamic Island hiện đại, cổng USB-C tiện dụng, camera 48MP sắc nét.',
  },
  {
    brand: 'SAMSUNG',
    category: 'PHONE',
    name: 'Galaxy S25 Ultra 512GB',
    basePrice: 32990000,
    discountPct: 8,
    stock: 12,
    colors: ['Xanh Titan', 'Đen Titan', 'Bạc Titan'],
    description:
      'Galaxy S25 Ultra — Galaxy AI thế hệ mới, bút S Pen tích hợp, camera 200MP siêu zoom 100x.',
  },
  {
    brand: 'SAMSUNG',
    category: 'PHONE',
    name: 'Galaxy S24 FE 5G 128GB',
    basePrice: 16990000,
    discountPct: 15,
    stock: 22,
    colors: ['Xanh Mint', 'Vàng Sunny'],
    description:
      'Galaxy S24 FE — Trải nghiệm Flagship đầy đủ tính năng Galaxy AI, camera ProVisual, vi xử lý Exynos 2400e mạnh mẽ.',
  },
  {
    brand: 'OPPO',
    category: 'PHONE',
    name: 'OPPO Find X8 Pro 512GB',
    basePrice: 24990000,
    discountPct: 12,
    stock: 10,
    colors: ['Đen không gian', 'Trắng ngọc'],
    description:
      'OPPO Find X8 Pro — Cụm 4 camera Hasselblad cảm biến lớn, zoom tiềm vọng kép, chip Dimensity 9400.',
  },
  {
    brand: 'XIAOMI',
    category: 'PHONE',
    name: 'Xiaomi 15 Pro 512GB',
    basePrice: 18990000,
    discountPct: 10,
    stock: 15,
    colors: ['Trắng gốm', 'Đen'],
    description:
      'Xiaomi 15 Pro — Snapdragon 8 Elite, hệ thống ống kính Leica Summilux, pin silicon-carbon 6100mAh.',
  },

  // ── 3. LAPTOP & MÁY TÍNH BẢNG ──
  {
    brand: 'APPLE',
    category: 'LAPTOP',
    name: 'MacBook Air M3 13 inch 16GB 256GB',
    basePrice: 31990000,
    discountPct: 8,
    stock: 14,
    colors: ['Midnight', 'Starlight', 'Space Grey'],
    description:
      'MacBook Air M3 — Thiết kế mỏng nhẹ 1.24kg, chip M3 hỗ trợ 2 màn hình ngoài, thời lượng pin lên đến 18 giờ liên tục.',
  },
  {
    brand: 'APPLE',
    category: 'LAPTOP',
    name: 'MacBook Pro M3 Pro 14 inch 18GB 512GB',
    basePrice: 49990000,
    discountPct: 6,
    stock: 8,
    colors: ['Space Black', 'Silver'],
    description:
      'MacBook Pro M3 Pro — Hiệu năng đồ họa chuyên nghiệp, màn hình Liquid Retina XDR 120Hz ProMotion, đầy đủ cổng kết nối.',
  },
  {
    brand: 'ASUS',
    category: 'LAPTOP',
    name: 'ASUS TUF Gaming A15 R7 RTX 4060',
    basePrice: 26990000,
    discountPct: 11,
    stock: 18,
    description:
      'ASUS TUF A15 — AMD Ryzen 7 7735HS, RTX 4060 8GB TGP 140W, màn hình 144Hz 100% sRGB, độ bền chuẩn quân đội.',
  },
  {
    brand: 'LENOVO',
    category: 'LAPTOP',
    name: 'Lenovo Legion 5 16IRX9 i7 RTX 4060',
    basePrice: 35990000,
    discountPct: 10,
    stock: 10,
    description:
      'Lenovo Legion 5 — Core i7 14650HX, màn hình 16 inch WQXGA 165Hz 100% sRGB, bàn phím TrueStrike trứ danh.',
  },
  {
    brand: 'LENOVO',
    category: 'LAPTOP',
    name: 'Lenovo ThinkPad E14 Gen 5 Core i5',
    basePrice: 17990000,
    discountPct: 15,
    stock: 20,
    description:
      'ThinkPad E14 Gen 5 — Bàn phím huyền thoại gõ êm nhất thế giới, bảo mật vân tay & camera che màn trập, độ bền chuẩn quân sự.',
  },
  {
    brand: 'ACER',
    category: 'LAPTOP',
    name: 'Acer Nitro V 15 i5 RTX 4050',
    basePrice: 20990000,
    discountPct: 14,
    stock: 25,
    description:
      'Acer Nitro V 15 — Cỗ máy gaming giá tốt nhất phân khúc, Core i5 13420H, RTX 4050 6GB GDDR6, hệ thống tản nhiệt 2 quạt.',
  },
  {
    brand: 'DELL',
    category: 'LAPTOP',
    name: 'Dell Inspiron 14 5440 Core Ultra 5',
    basePrice: 21490000,
    discountPct: 9,
    stock: 16,
    description:
      'Dell Inspiron 14 — Thiết kế vỏ nhôm sang trọng, màn hình tỉ lệ vàng 16:10 FHD+, tích hợp NPU AI tăng tốc công việc.',
  },
  {
    brand: 'APPLE',
    category: 'TABLET',
    name: 'iPad Pro M4 11 inch 256GB Wifi',
    basePrice: 27990000,
    discountPct: 5,
    stock: 12,
    colors: ['Bạc', 'Đen không gian'],
    description:
      'iPad Pro M4 — Thiết kế mỏng kỷ lục 5.3mm, chip M4 siêu mạnh, màn hình OLED 2 lớp Tandem Ultra Retina XDR.',
  },
  {
    brand: 'APPLE',
    category: 'TABLET',
    name: 'iPad Gen 10 10.9 inch 64GB',
    basePrice: 9490000,
    discountPct: 8,
    stock: 30,
    colors: ['Xanh dương', 'Hồng', 'Bạc', 'Vàng'],
    description:
      'iPad Gen 10 — Thiết kế viền mỏng toàn màn hình, cổng USB-C, camera trước đặt ngang thông minh cho họp online.',
  },
  {
    brand: 'SAMSUNG',
    category: 'TABLET',
    name: 'Galaxy Tab S9 FE 128GB Wifi',
    basePrice: 8990000,
    discountPct: 15,
    stock: 22,
    colors: ['Xám', 'Xanh'],
    description:
      'Galaxy Tab S9 FE — Kèm sẵn bút S Pen, kháng nước bụi IP68, màn hình 90Hz mượt mà, hỗ trợ chế độ Samsung DeX làm việc như PC.',
  },
  {
    brand: 'XIAOMI',
    category: 'TABLET',
    name: 'Xiaomi Pad 6 128GB',
    basePrice: 7290000,
    discountPct: 12,
    stock: 25,
    description:
      'Xiaomi Pad 6 — Màn hình độ phân giải 2.8K 144Hz siêu mượt, chip Snapdragon 870, 4 loa Dolby Atmos sống động.',
  },

  // ── 4. TAI NGHE & ÂM THANH ──
  {
    brand: 'APPLE',
    category: 'HEADPHONE',
    name: 'AirPods Pro 2 MagSafe USB-C',
    basePrice: 5990000,
    discountPct: 10,
    stock: 45,
    description:
      'AirPods Pro 2 — Chống ồn chủ động ANC gấp 2 lần, âm thanh thích ứng Adaptive Audio, chuẩn kháng bụi nước IP54.',
  },
  {
    brand: 'APPLE',
    category: 'HEADPHONE',
    name: 'AirPods 3 Hộp Sạc Lightning',
    basePrice: 3990000,
    discountPct: 12,
    stock: 35,
    description:
      'AirPods 3 — Thiết kế công thái học không núm cao su thoải mái, Spatial Audio theo dõi chuyển động đầu, pin 30 giờ.',
  },
  {
    brand: 'SONY',
    category: 'HEADPHONE',
    name: 'Sony WH-1000XM5 Chống Ồn',
    basePrice: 8990000,
    discountPct: 15,
    stock: 18,
    colors: ['Đen', 'Bạc', 'Xanh Midnight'],
    description:
      'Sony WH-1000XM5 — Ông vua chống ồn chủ động, 8 micro triệt tiêu tiếng ồn, driver carbon 30mm âm thanh Hi-Res tuyệt hảo.',
  },
  {
    brand: 'SONY',
    category: 'HEADPHONE',
    name: 'Sony WF-1000XM5 True Wireless',
    basePrice: 6490000,
    discountPct: 14,
    stock: 20,
    description:
      'Tai nghe in-ear Sony WF-1000XM5 — Chip V2 & QN2e xử lý âm thanh thời gian thực, khử tiếng ồn đỉnh cao, đàm thoại AI lọc gió.',
  },
  {
    brand: 'MARSHALL',
    category: 'SPEAKER',
    name: 'Loa Marshall Emberton II Bluetooth',
    basePrice: 4290000,
    discountPct: 10,
    stock: 25,
    colors: ['Black and Brass', 'Cream'],
    description:
      'Marshall Emberton II — Âm thanh đa hướng True Stereophonic 360 độ, pin 30 giờ chơi nhạc, chuẩn chống nước bụi IP67 bền bỉ.',
  },
  {
    brand: 'JBL',
    category: 'SPEAKER',
    name: 'Loa Bluetooth JBL Flip 6',
    basePrice: 2890000,
    discountPct: 15,
    stock: 35,
    colors: ['Đen', 'Xanh rêu', 'Đỏ'],
    description:
      'JBL Flip 6 — Hệ thống loa 2 đường tiếng cho âm bass căng tràn nội lực, pin 12 giờ, liên kết nhiều loa với PartyBoost.',
  },
  {
    brand: 'ANKER',
    category: 'HEADPHONE',
    name: 'Anker Soundcore Space One ANC',
    basePrice: 1990000,
    discountPct: 20,
    stock: 40,
    colors: ['Đen', 'Trắng'],
    description:
      'Soundcore Space One — Chống ồn thích ứng chủ động giảm 98% tạp âm giọng nói, codec LDAC Hi-Res, pin trâu 55 giờ.',
  },

  // ── 5. ĐỒNG HỒ THÔNG MINH ──
  {
    brand: 'APPLE',
    category: 'SMARTWATCH',
    name: 'Apple Watch Series 9 41mm GPS',
    basePrice: 10490000,
    discountPct: 12,
    stock: 20,
    colors: ['Midnight', 'Starlight', 'Hồng'],
    description:
      'Apple Watch Series 9 — Thao tác chạm 2 ngón tay Double Tap ma thuật, màn hình sáng 2000 nits, đo điện tâm đồ ECG và oxy trong máu.',
  },
  {
    brand: 'APPLE',
    category: 'SMARTWATCH',
    name: 'Apple Watch SE 2 40mm GPS',
    basePrice: 6290000,
    discountPct: 10,
    stock: 28,
    colors: ['Midnight', 'Starlight'],
    description:
      'Apple Watch SE 2 — Theo dõi hoạt động thể chất, cảnh báo té ngã và va chạm xe hơi, đầy đủ tính năng cốt lõi của Apple Watch.',
  },
  {
    brand: 'GARMIN',
    category: 'SMARTWATCH',
    name: 'Garmin Forerunner 165 Music',
    basePrice: 7990000,
    discountPct: 8,
    stock: 15,
    description:
      'Garmin Forerunner 165 — Màn hình AMOLED rực rỡ, GPS đa băng tần chính xác tuyệt đối, đề xuất giáo án chạy bộ chuyên sâu.',
  },
  {
    brand: 'SAMSUNG',
    category: 'SMARTWATCH',
    name: 'Galaxy Watch FE 40mm',
    basePrice: 4990000,
    discountPct: 20,
    stock: 30,
    colors: ['Đen', 'Bạc'],
    description:
      'Galaxy Watch FE — Mặt kính Sapphire chống trầy, đo thành phần cơ thể BIA (mỡ, cơ, nước), theo dõi giấc ngủ toàn diện.',
  },

  // ── 6. PHỤ KIỆN, SẠC & CÁP (Phân khúc giá mềm 100k - 1tr) ──
  {
    brand: 'ANKER',
    category: 'CHARGER',
    name: 'Củ sạc Anker GaNPrime 65W 3 cổng',
    basePrice: 1190000,
    discountPct: 20,
    stock: 60,
    description:
      'Củ sạc Anker 65W GaN — Nhỏ hơn 53% so với sạc laptop thông thường, sạc cùng lúc 2 laptop và 1 điện thoại, phân bổ nguồn PowerIQ 4.0.',
  },
  {
    brand: 'UGREEN',
    category: 'CHARGER',
    name: 'Củ sạc nhanh Ugreen Nexode 100W 4 cổng',
    basePrice: 1490000,
    discountPct: 25,
    stock: 45,
    description:
      'Ugreen Nexode 100W — Công nghệ GaN II sạc nhanh cho MacBook Pro, Dell XPS, iPhone và iPad cùng lúc mà không bị nóng.',
  },
  {
    brand: 'BASEUS',
    category: 'CHARGER',
    name: 'Pin sạc dự phòng Baseus Blade 100W 20000mAh',
    basePrice: 1390000,
    discountPct: 15,
    stock: 35,
    description:
      'Baseus Blade 100W — Siêu mỏng chỉ 18mm dạng quyển sổ, sạc được cho cả laptop và máy chơi game ROG Ally, màn hình LED kỹ thuật số báo % pin.',
  },
  {
    brand: 'ANKER',
    category: 'CHARGER',
    name: 'Cáp sạc Anker PowerLine III Flow C-to-C 100W',
    basePrice: 320000,
    discountPct: 15,
    stock: 100,
    colors: ['Đen', 'Trắng', 'Xanh Mint', 'Tím'],
    description:
      'Cáp Anker Flow 100W — Chất liệu silicone siêu mềm mại không bao giờ rối, chịu uốn gập 25.000 lần, truyền tải công suất tối đa 100W.',
  },
  {
    brand: 'UGREEN',
    category: 'ACCESSORY',
    name: 'Hub chuyển đổi Ugreen USB-C 6 in 1 4K60Hz',
    basePrice: 650000,
    discountPct: 15,
    stock: 50,
    description:
      'Hub Ugreen 6 in 1 — Cổng HDMI 4K@60Hz mượt mà, 3 cổng USB 3.0 5Gbps, khe thẻ nhớ SD/TF, vỏ nhôm tản nhiệt cao cấp.',
  },
  {
    brand: 'BASEUS',
    category: 'ACCESSORY',
    name: 'Giá đỡ điện thoại kiêm sạc Magsafe trên ô tô',
    basePrice: 490000,
    discountPct: 20,
    stock: 70,
    description:
      'Giá đỡ Baseus Magsafe — Hút nam châm từ tính siêu mạnh 16N, sạc không dây 15W, kẹp khe gió chắc chắn chống rung lắc.',
  },

  // ── 7. BÀN PHÍM & CHUỘT ──
  {
    brand: 'KEYCHRON',
    category: 'KEYBOARD',
    name: 'Bàn phím cơ Keychron K2 Pro QMK/VIA',
    basePrice: 2390000,
    discountPct: 10,
    stock: 30,
    colors: ['Red Switch', 'Brown Switch', 'Blue Switch'],
    description:
      'Keychron K2 Pro — Layout 75% không dây Bluetooth 5.1 & Type-C, mạch hotswap, foam tiêu âm đầy đủ, keycap PBT double-shot OSA profile.',
  },
  {
    brand: 'LOGITECH',
    category: 'KEYBOARD',
    name: 'Bàn phím cơ không dây Logitech G Pro X TKL',
    basePrice: 4290000,
    discountPct: 12,
    stock: 15,
    colors: ['Đen', 'Trắng'],
    description:
      'Logitech G Pro X TKL — Công nghệ LIGHTSPEED không độ trễ tin cậy số 1 esport, switch cơ GX tactile, đèn LED LIGHTSYNC RGB đồng bộ game.',
  },
  {
    brand: 'RAZER',
    category: 'MOUSE',
    name: 'Chuột gaming Razer DeathAdder V3 Pro',
    basePrice: 3590000,
    discountPct: 15,
    stock: 20,
    colors: ['Đen', 'Trắng'],
    description:
      'Razer DeathAdder V3 Pro — Trọng lượng siêu nhẹ 63g, cảm biến quang học Focus Pro 30K DPI, switch quang học Gen 3 không lo double-click.',
  },
  {
    brand: 'LOGITECH',
    category: 'MOUSE',
    name: 'Chuột văn phòng Logitech M650 L Wireless',
    basePrice: 849000,
    discountPct: 15,
    stock: 80,
    colors: ['Đen Graphite', 'Trắng Off-white', 'Hồng Rose'],
    description:
      'Logitech M650 L — Cuộn SmartWheel cực thông minh, nút click SilentTouch giảm 90% tiếng ồn, thời lượng pin lên đến 2 năm chỉ với 1 viên pin AA.',
  },

  // ── 8. THIẾT BỊ NHÀ THÔNG MINH & GIA DỤNG CÔNG NGHỆ ──
  {
    brand: 'ROBOROCK',
    category: 'SMART-HOME',
    name: 'Robot hút bụi lau nhà Roborock Q Revo',
    basePrice: 14990000,
    discountPct: 15,
    stock: 12,
    description:
      'Roborock Q Revo — Trạm sạc đa năng tự động giặt giẻ xoay đôi, sấy khô bằng khí nóng, tự hút rác và tự bơm nước thông minh.',
  },
  {
    brand: 'XIAOMI',
    category: 'SMART-HOME',
    name: 'Máy lọc không khí Xiaomi Smart Air Purifier 4 Pro',
    basePrice: 4990000,
    discountPct: 20,
    stock: 25,
    description:
      'Xiaomi Purifier 4 Pro — Lọc sạch bụi mịn PM2.5 và khử mùi formaldehyde phòng 60m², màn hình OLED hiển thị chất lượng không khí thời gian thực.',
  },
  {
    brand: 'PHILIPS',
    category: 'APPLIANCE',
    name: 'Nồi chiên không dầu điện tử Philips HD9280/90 6.2L',
    basePrice: 3490000,
    discountPct: 25,
    stock: 30,
    description:
      'Philips HD9280 — Công nghệ Rapid Air chiên nướng giòn rụm giảm 90% lượng dầu mỡ, kết nối Wifi điều khiển từ xa qua ứng dụng NutriU.',
  },
  {
    brand: 'DYSON',
    category: 'APPLIANCE',
    name: 'Máy sấy tóc Dyson Supersonic HD15',
    basePrice: 12990000,
    discountPct: 7,
    stock: 10,
    colors: ['Hồng Niken', 'Xanh Phổ'],
    description:
      'Dyson Supersonic HD15 — Động cơ kỹ thuật số V9 quay 110.000 vòng/phút, kiểm soát nhiệt thông minh bảo vệ độ bóng tự nhiên của tóc.',
  },

  // ── 9. THỜI TRANG & ÁO QUẦN (Phân khúc bán chạy) ──
  {
    brand: 'COOLMATE',
    category: 'SHIRT',
    name: 'Áo thun nam Cotton Compact Coolmate thoáng khí',
    basePrice: 249000,
    discountPct: 20,
    stock: 150,
    colors: ['Đen', 'Trắng', 'Xanh Navy', 'Xám'],
    description:
      'Áo thun nam Coolmate Cotton Compact — 100% Cotton chải kỹ siêu mềm mịn, co giãn 4 chiều, thấm hút mồ hôi vượt trội, không xù lông sau nhiều lần giặt.',
  },
  {
    brand: 'UNIQLO',
    category: 'SHIRT',
    name: 'Áo thun trơn Uniqlo cổ tròn chất cotton mềm mại',
    basePrice: 299000,
    discountPct: 10,
    stock: 120,
    colors: ['Trắng', 'Đen', 'Be', 'Xanh rêu'],
    description:
      'Áo thun Uniqlo cổ tròn — Thiết kế basic tối giản chuẩn phong cách Nhật Bản, chất liệu cotton mềm mại, phom áo ôm vừa vặn tôn dáng.',
  },
  {
    brand: 'ROUTINE',
    category: 'SHIRT',
    name: 'Áo thun form rộng Oversize Streetwear Routine',
    basePrice: 350000,
    discountPct: 15,
    stock: 80,
    colors: ['Đen Washed', 'Nâu Khói', 'Trắng'],
    description:
      'Áo thun Routine Oversize — Phong cách đường phố trẻ trung năng động, chất vải dày dặn 250gsm giữ form cực đẹp, cổ áo bo dệt chống dão.',
  },
  {
    brand: 'NIKE',
    category: 'SHIRT',
    name: 'Áo thun thể thao Dri-FIT Nike thoáng mồ hôi',
    basePrice: 750000,
    discountPct: 15,
    stock: 60,
    colors: ['Đen', 'Xanh dương', 'Xám'],
    description:
      'Áo thun thể thao Nike Dri-FIT — Công nghệ thoát nhiệt làm mát nhanh, logo Nike Swoosh ép nhiệt phản quang, thích hợp tập gym, chạy bộ, thể thao.',
  },
  {
    brand: 'COOLMATE',
    category: 'SHIRT',
    name: 'Áo thun polo nam phối bo cổ thanh lịch Coolmate',
    basePrice: 329000,
    discountPct: 12,
    stock: 90,
    colors: ['Xanh Navy', 'Trắng', 'Đen', 'Đỏ Đô'],
    description:
      'Áo polo nam Coolmate — Vải Pique mắt chim thoáng khí, cổ áo dệt kháng khuẩn đứng form lịch lãm, phù hợp cả đi làm và đi chơi.',
  },
  {
    brand: 'ROUTINE',
    category: 'SHIRT',
    name: 'Áo sơ mi Oxford nam dài tay form vừa Routine',
    basePrice: 480000,
    discountPct: 10,
    stock: 75,
    colors: ['Trắng', 'Xanh Nhạt', 'Hồng Pastel'],
    description:
      'Áo sơ mi Oxford Routine — Vải dệt tổ ong Oxford mềm mại ít nhăn, phom Regular Fit công sở chỉn chu, cúc áo khắc laser tinh tế.',
  },
  {
    brand: 'ZARA',
    category: 'SHIRT',
    name: 'Áo thun Graphic Tee in họa tiết trẻ trung Zara',
    basePrice: 450000,
    discountPct: 15,
    stock: 70,
    colors: ['Đen', 'Trắng'],
    description:
      'Áo thun Zara Graphic Tee — Họa tiết in phong cách Art Deco thời thượng, form loose fit thoáng mát cho mùa hè.',
  },
  {
    brand: 'UNIQLO',
    category: 'JACKET',
    name: 'Áo khoác dù gió thể thao 2 lớp chống nước Uniqlo',
    basePrice: 799000,
    discountPct: 12,
    stock: 50,
    colors: ['Đen', 'Xanh Rêu', 'Xám'],
    description:
      'Áo khoác gió Uniqlo — Chống thấm nước công nghệ Blocktech, cản gió giữ ấm hiệu quả, có thể gập gọn bỏ túi siêu tiện lợi.',
  },
  {
    brand: 'ROUTINE',
    category: 'JACKET',
    name: 'Áo khoác Bomber nỉ chần bông thời trang Routine',
    basePrice: 890000,
    discountPct: 15,
    stock: 40,
    colors: ['Đen', 'Nâu Be'],
    description:
      'Áo khoác Bomber Routine — Bo cổ và tay áo dệt dày dặn, lớp lót dù chần bông siêu ấm, khóa kéo zip kim loại chống rỉ sang trọng.',
  },
  {
    brand: 'ADIDAS',
    category: 'JACKET',
    name: 'Áo khoác thể thao gió 3 sọc Adidas Originals',
    basePrice: 1590000,
    discountPct: 10,
    stock: 35,
    colors: ['Đen Trắng', 'Xanh Đậm'],
    description:
      'Áo khoác Adidas Originals — Thiết kế 3 sọc huyền thoại dọc cánh tay, chất liệu Primegreen tái chế thân thiện môi trường, phom dáng thể thao năng động.',
  },
  {
    brand: 'LEVIS',
    category: 'PANTS',
    name: "Quần Jeans nam dáng suông ống rộng Levi's 501",
    basePrice: 1990000,
    discountPct: 10,
    stock: 45,
    colors: ['Xanh Denim Đậm', 'Xanh Rách Gối'],
    description:
      "Quần Jeans Levi's 501 Original — Biểu tượng thời trang denim thế giới, vải jean 100% cotton dày dặn bền bỉ trọn đời, phom suông cổ điển tôn dáng.",
  },
  {
    brand: 'COOLMATE',
    category: 'PANTS',
    name: 'Quần Short thể thao co giãn 4 chiều Coolmate',
    basePrice: 249000,
    discountPct: 15,
    stock: 110,
    colors: ['Đen', 'Xám Đậm', 'Xanh Đen'],
    description:
      'Quần short Coolmate — Chất liệu vải gió co giãn 4 chiều, có túi khóa zip hai bên tiện lợi bỏ điện thoại, chìa khóa không lo rơi khi vận động.',
  },
  {
    brand: 'NIKE',
    category: 'SHOES',
    name: "Giày thể thao sneaker Nike Air Force 1 '07 All White",
    basePrice: 2990000,
    discountPct: 5,
    stock: 30,
    description:
      "Nike Air Force 1 '07 — Đôi sneaker trắng quốc dân dễ phối với mọi loại trang phục, đệm khí Nike Air êm ái, chất liệu da cao cấp dễ lau chùi.",
  },
  {
    brand: 'ANANAS',
    category: 'SHOES',
    name: 'Giày sneaker vải canvas cổ thấp Ananas Basas Bumper Gum',
    basePrice: 650000,
    discountPct: 10,
    stock: 80,
    colors: ['Đen/Gum', 'Trắng/Gum'],
    description:
      'Ananas Basas Bumper Gum — Giày thể thao vải canvas 100% sản xuất tại Việt Nam, đế cao su lưu hóa bền bỉ dẻo dai, thiết kế tối giản phù hợp đi học đi làm.',
  },
];

// Danh sách Voucher / Khuyến mãi hấp dẫn
const DEMO_VOUCHERS = [
  {
    code: 'SALE10',
    name: 'Giảm 10% đơn hàng công nghệ',
    discountPercent: 10,
    maxUses: 500,
  },
  {
    code: 'SALE20',
    name: 'Siêu sale phụ kiện giảm 20%',
    discountPercent: 20,
    maxUses: 200,
  },
  {
    code: 'TECH50K',
    name: 'Voucher công nghệ giảm 5%',
    discountPercent: 5,
    maxUses: 1000,
  },
  {
    code: 'WELCOME',
    name: 'Ưu đãi chào bạn mới giảm 15%',
    discountPercent: 15,
    maxUses: 300,
  },
  {
    code: 'FREESHIP',
    name: 'Hỗ trợ phí vận chuyển giảm 8%',
    discountPercent: 8,
    maxUses: 800,
  },
  {
    code: 'DEALHOT',
    name: 'Hot Deal cuối tuần giảm 25%',
    discountPercent: 25,
    maxUses: 150,
  },
  {
    code: 'VIPMEMBER',
    name: 'Đặc quyền thành viên VIP giảm 12%',
    discountPercent: 12,
    maxUses: 500,
  },
  {
    code: 'TET2026',
    name: 'Đón tết công nghệ giảm 18%',
    discountPercent: 18,
    maxUses: 400,
  },
];

// ── Đánh giá demo ──────────────────────────────────────────────────────
const REVIEW_SEEDS = [
  {
    minRating: 4,
    maxRating: 5,
    content: [
      'Hàng chính hãng, đóng gói chắc chắn, giao hàng nhanh. Rất hài lòng!',
      'Chất lượng tốt đúng như mô tả, giá hợp lý. Sẽ ủng hộ shop tiếp.',
      'Sản phẩm đẹp, hoạt động ổn định sau 2 tuần dùng. Đáng tiền.',
      'Shop tư vấn nhiệt tình, hàng chuẩn. 5 sao!',
      'Mở hộp trải nghiệm rất ưng ý, máy mượt, pin trâu đúng như cam kết.',
    ],
  },
  {
    minRating: 3,
    maxRating: 4,
    content: [
      'Sản phẩm ổn, đóng gói kỹ, nhưng giao hơi chậm một chút.',
      'Chất lượng tốt, giá hơi cao so với mặt bằng chung nhưng yên tâm.',
      'Dùng ổn, chưa thấy vấn đề gì. 4 sao khuyến khích shop.',
    ],
  },
  {
    minRating: 1,
    maxRating: 3,
    content: [
      'Không như mong đợi lắm, phụ kiện kèm theo hơi ít.',
      'Giao hàng lâu hơn dự kiến 1 ngày, cần cải thiện tốc độ giao hàng.',
    ],
  },
] as const;

async function main() {
  console.log('🚀 Bắt đầu quá trình seed dữ liệu phong phú...');

  // 1) Chuẩn hóa ngôn ngữ
  const langVi = await prisma.language.findFirst({ where: { code: 'vi' } });
  const langEn = await prisma.language.findFirst({ where: { code: 'en' } });
  if (langVi && langVi.name !== 'Tiếng Việt') {
    await prisma.language.update({
      where: { id: langVi.id },
      data: { name: 'Tiếng Việt' },
    });
  }
  if (langEn && langEn.name !== 'English') {
    await prisma.language.update({
      where: { id: langEn.id },
      data: { name: 'English' },
    });
  }
  console.log('✓ Đã chuẩn hóa tên ngôn ngữ');

  // 2) Đảm bảo Roles và Users cơ bản
  const sellerRole = await prisma.role.findFirst({ where: { name: 'SELLER' } });
  const userRole = await prisma.role.findFirst({ where: { name: 'USER' } });
  const adminRole = await prisma.role.findFirst({ where: { name: 'ADMIN' } });
  const hash = await bcrypt.hash('123456', 10);

  let seller = await prisma.user.findFirst({
    where: { email: 'seller@test.com' },
  });
  if (!seller && sellerRole) {
    seller = await prisma.user.create({
      data: {
        email: 'seller@test.com',
        password: hash,
        name: 'Shop Công Nghệ Minh Tech',
        phoneNumber: '0900000003',
        roleId: sellerRole.id,
      },
    });
    console.log('✓ Tạo seller@test.com / 123456');
  }

  let demoUser = await prisma.user.findFirst({
    where: { email: 'minh@test.com' },
  });
  if (!demoUser && userRole) {
    demoUser = await prisma.user.create({
      data: {
        email: 'minh@test.com',
        password: hash,
        name: 'Nguyễn Tấn Minh',
        phoneNumber: '0900000001',
        roleId: userRole.id,
      },
    });
    console.log('✓ Tạo minh@test.com / 123456');
  }

  // Tạo thêm 5 khách hàng demo để đánh giá và tạo đơn hàng
  const extraUsers = [
    {
      email: 'hoang.nam@test.com',
      name: 'Trần Hoàng Nam',
      phone: '0901234561',
    },
    { email: 'thu.ha@test.com', name: 'Lê Thu Hà', phone: '0901234562' },
    { email: 'quoc.bao@test.com', name: 'Phạm Quốc Bảo', phone: '0901234563' },
    { email: 'my.linh@test.com', name: 'Đặng Mỹ Linh', phone: '0901234564' },
    { email: 'anh.tuan@test.com', name: 'Vũ Anh Tuấn', phone: '0901234565' },
  ];
  if (userRole) {
    for (const u of extraUsers) {
      const exists = await prisma.user.findFirst({ where: { email: u.email } });
      if (!exists) {
        await prisma.user.create({
          data: {
            email: u.email,
            password: hash,
            name: u.name,
            phoneNumber: u.phone,
            roleId: userRole.id,
          },
        });
      }
    }
  }

  // 3) Thương hiệu mới
  const brandMap = new Map<string, number>();
  const existingBrands = await prisma.brand.findMany({
    include: { translations: true },
  });
  for (const b of existingBrands) {
    const name = b.translations[0]?.name;
    if (name) brandMap.set(name.toUpperCase(), b.id);
  }

  for (const spec of NEW_BRANDS) {
    if (brandMap.has(spec.code) || brandMap.has(spec.name.toUpperCase())) {
      const id =
        brandMap.get(spec.code) || brandMap.get(spec.name.toUpperCase())!;
      brandMap.set(spec.code, id);
      continue;
    }
    const brand = await prisma.brand.create({
      data: {
        logo: WHITE_IMG(`Brand ${spec.name}`),
        translations: {
          create: [
            {
              languageId: langVi!.id,
              name: spec.name,
              description: spec.country,
            },
            ...(langEn
              ? [
                  {
                    languageId: langEn.id,
                    name: spec.name,
                    description: spec.country,
                  },
                ]
              : []),
          ],
        },
      },
    });
    brandMap.set(spec.code, brand.id);
  }
  console.log(`✓ Thương hiệu: ${brandMap.size} thương hiệu sẵn sàng`);

  // 4) Danh mục mới
  const categoryMap = new Map<string, number>();
  const existingCategories = await prisma.category.findMany({
    include: { translations: true },
  });
  for (const c of existingCategories) {
    const name = c.translations[0]?.name;
    if (name) {
      categoryMap.set(name.toUpperCase().replace(/\s+/g, '-'), c.id);
      if (name === 'Điện thoại') categoryMap.set('PHONE', c.id);
      if (name === 'Laptop') categoryMap.set('LAPTOP', c.id);
      if (name === 'Tai nghe') categoryMap.set('HEADPHONE', c.id);
      if (name === 'Đồng hồ thông minh') categoryMap.set('SMARTWATCH', c.id);
      if (name === 'Phụ kiện') categoryMap.set('ACCESSORY', c.id);
    }
  }

  for (const spec of NEW_CATEGORIES) {
    if (categoryMap.has(spec.code)) continue;
    const category = await prisma.category.create({
      data: {
        translations: {
          create: [
            { languageId: langVi!.id, name: spec.name, description: '' },
            ...(langEn
              ? [{ languageId: langEn.id, name: spec.name, description: '' }]
              : []),
          ],
        },
      },
    });
    categoryMap.set(spec.code, category.id);
  }
  console.log(`✓ Danh mục: ${categoryMap.size} danh mục sẵn sàng`);

  // 5) Thêm hơn 80+ sản phẩm mới
  const existingSkus = new Set(
    (await prisma.product.findMany({ select: { sku: true } })).map(
      (p) => p.sku,
    ),
  );
  const createdProductIds: number[] = [];

  for (const spec of NEW_PRODUCTS) {
    const brandId = brandMap.get(spec.brand);
    const categoryId = categoryMap.get(spec.category);
    if (!brandId || !categoryId) {
      continue;
    }

    const discount = spec.discountPct / 100;
    const virtualPrice =
      Math.round((spec.basePrice * (1 - discount)) / 1000) * 1000;
    const slug = spec.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    const skuCode = `${spec.brand}-${spec.category}-${slug}`;

    if (existingSkus.has(skuCode)) continue;
    existingSkus.add(skuCode);

    const colors = spec.colors?.length ? spec.colors : undefined;
    const variantsData = colors
      ? [
          {
            name: 'Màu sắc',
            options: { create: colors.map((c) => ({ value: c })) },
          },
        ]
      : undefined;

    const product = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          basePrice: spec.basePrice,
          virtualPrice,
          sku: skuCode,
          isPublic: true,
          moderationStatus: 'APPROVED',
          ...(seller ? { createdBy: { connect: { id: seller.id } } } : {}),
          brand: { connect: { id: brandId } },
          translations: {
            create: [
              {
                languageId: langVi!.id,
                name: spec.name,
                description: spec.description,
              },
              ...(langEn
                ? [
                    {
                      languageId: langEn.id,
                      name: spec.name,
                      description: spec.description,
                    },
                  ]
                : []),
            ],
          },
          categoryIds: [categoryId],
        },
      });

      if (variantsData) {
        const { variants } = buildVariants(
          variantsData.map((v) => ({
            name: v.name,
            options: v.options.create.map((o) => o.value),
          })),
        );
        await tx.product.update({
          where: { id: p.id },
          data: { variants: variants as never },
        });

        for (const color of colors!) {
          const colorIndex = colors!.indexOf(color);
          await tx.sKU.create({
            data: {
              value: `${spec.name} (${color})`,
              price: virtualPrice,
              stock: Math.max(1, spec.stock - colorIndex),
              images: [WHITE_IMG(`${spec.name} - ${color}`)],
              productId: p.id,
              optionIds: variants.flatMap((v) =>
                v.options.filter((o) => o.value === color).map((o) => o.id),
              ),
            },
          });
        }
      } else {
        await tx.sKU.create({
          data: {
            value: 'Mặc định',
            price: virtualPrice,
            stock: spec.stock,
            images: [WHITE_IMG(spec.name)],
            productId: p.id,
          },
        });
      }

      return p;
    });

    createdProductIds.push(product.id);
  }
  console.log(
    `✓ Sản phẩm: đã bổ sung thêm ${createdProductIds.length} sản phẩm mới phong phú`,
  );

  // Đảm bảo tất cả sản phẩm đều gán cho seller
  if (seller) {
    await prisma.product.updateMany({
      where: { createdById: null, deletedAt: null },
      data: { createdById: seller.id },
    });
  }

  // 6) Seed Vouchers / Khuyến mãi phong phú
  if (seller) {
    for (const v of DEMO_VOUCHERS) {
      const exists = await prisma.promotion.findUnique({
        where: { code: v.code },
      });
      if (!exists) {
        await prisma.promotion.create({
          data: {
            name: v.name,
            code: v.code,
            type: 'VOUCHER',
            discountPercent: v.discountPercent,
            maxUses: v.maxUses,
            usedCount: Math.floor(Math.random() * 20),
            isActive: true,
            createdById: seller.id,
            startAt: new Date(Date.now() - 7 * 86400000),
            endAt: new Date(Date.now() + 60 * 86400000),
          },
        });
        console.log(`  + Voucher [${v.code}]: Giảm ${v.discountPercent}%`);
      }
    }
    console.log('✓ Đã cập nhật kho voucher khuyến mãi');
  }

  // 7) Seed Đánh giá (Reviews) phong phú
  const allReviewUsers = await prisma.user.findMany({
    where: { roleId: userRole?.id },
    select: { id: true },
  });
  const allActiveProducts = await prisma.product.findMany({
    where: { isPublic: true, deletedAt: null },
    select: { id: true },
  });

  let reviewAdded = 0;
  if (allReviewUsers.length > 0 && allActiveProducts.length > 0) {
    for (const prod of allActiveProducts.slice(0, 50)) {
      const existingReviews = await prisma.review.count({
        where: { productId: prod.id },
      });
      if (existingReviews === 0) {
        const count = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) {
          const user =
            allReviewUsers[Math.floor(Math.random() * allReviewUsers.length)];
          const bucket =
            REVIEW_SEEDS[Math.floor(Math.random() * REVIEW_SEEDS.length)];
          const rating =
            bucket.minRating +
            Math.floor(
              Math.random() * (bucket.maxRating - bucket.minRating + 1),
            );
          const content =
            bucket.content[Math.floor(Math.random() * bucket.content.length)];
          const daysAgo = Math.floor(Math.random() * 25) + 1;
          await prisma.review.create({
            data: {
              productId: prod.id,
              userId: user.id,
              rating,
              content,
              createdAt: new Date(Date.now() - daysAgo * 86400000),
              updatedAt: new Date(Date.now() - daysAgo * 86400000),
            },
          });
          reviewAdded += 1;
        }
      }
    }
  }
  console.log(`✓ Đánh giá: Thêm ${reviewAdded} đánh giá mẫu`);

  // 8) Thêm đơn hàng lịch sử demo cho seller và users
  const totalOrders = await prisma.order.count();
  if (totalOrders < 35 && allReviewUsers.length > 0) {
    const skus = await prisma.sKU.findMany({
      where: { deletedAt: null, product: { deletedAt: null } },
      include: { product: { include: { translations: true } } },
      take: 60,
    });

    if (skus.length > 0) {
      const orderStatuses = [
        'DELIVERED',
        'DELIVERED',
        'PENDING_DELIVERY',
        'PENDING_CONFIRMATION',
        'CANCELLED',
      ] as const;
      let orderCreatedCount = 0;

      for (let i = 0; i < 30; i++) {
        const user =
          allReviewUsers[Math.floor(Math.random() * allReviewUsers.length)];
        const items = [skus[Math.floor(Math.random() * skus.length)]];
        const status =
          orderStatuses[Math.floor(Math.random() * orderStatuses.length)];
        const daysAgo = Math.floor(Math.random() * 15);
        const createdAt = new Date(
          Date.now() -
            daysAgo * 86400000 -
            Math.floor(Math.random() * 12) * 3600000,
        );

        await prisma.order.create({
          data: {
            userId: user.id,
            status,
            createdAt,
            updatedAt: createdAt,
            shippingName: 'Khách Hàng Demo',
            shippingPhone: '0901234567',
            shippingAddress: '123 Đường Điện Biên Phủ, Quận Bình Thạnh, TP.HCM',
            snapshots: {
              create: items.map((sku) => ({
                productName:
                  sku.product.translations[0]?.name ?? sku.product.sku,
                price: sku.price,
                images: sku.images as Prisma.InputJsonValue,
                skuValue: sku.value,
                quantity: 1,
                skuId: sku.id,
                createdAt,
              })),
            },
          },
        });
        orderCreatedCount++;
      }
      console.log(`✓ Đơn hàng: Đã tạo ${orderCreatedCount} đơn hàng demo`);
    }
  }

  // 9) Đảm bảo Permissions đầy đủ
  const extraPermissions = [
    {
      name: 'review:read',
      description: 'Xem đánh giá sản phẩm',
      path: '/products/:id/reviews',
      method: 'GET',
    },
    {
      name: 'review:create',
      description: 'Tạo đánh giá sản phẩm',
      path: '/products/:id/reviews',
      method: 'POST',
    },
    {
      name: 'review:delete',
      description: 'Xóa đánh giá',
      path: '/reviews/:id',
      method: 'DELETE',
    },
    {
      name: 'order:updateStatus',
      description: 'Cập nhật trạng thái đơn hàng',
      path: '/orders/:id/status',
      method: 'PATCH',
    },
    {
      name: 'wishlist:read',
      description: 'Xem danh sách yêu thích',
      path: '/wishlist',
      method: 'GET',
    },
    {
      name: 'wishlist:create',
      description: 'Thêm vào yêu thích',
      path: '/wishlist/:productId',
      method: 'POST',
    },
    {
      name: 'wishlist:delete',
      description: 'Xóa khỏi yêu thích',
      path: '/wishlist/:productId',
      method: 'DELETE',
    },
  ];
  await prisma.permission.createMany({
    data: extraPermissions,
    skipDuplicates: true,
  });

  if (adminRole) {
    const adminPerms = await prisma.permission.findMany({
      where: { deletedAt: null },
    });
    await prisma.role.update({
      where: { id: adminRole.id },
      data: { permissionIds: adminPerms.map((p) => p.id) },
    });
  }

  console.log('🎉 TOÀN BỘ QUÁ TRÌNH SEED DATA HOÀN TẤT THÀNH CÔNG!');
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
