/**
 * Seed dữ liệu demo phong phú cho sàn.
 *
 * Chạy: npx tsx scripts/seed-demo.ts
 * Idempotent — có thể chạy lại nhiều lần mà không trùng dữ liệu.
 *
 * Nội dung:
 *  - Sửa lỗi font tên ngôn ngữ ("Ti?ng Vi?t" -> "Tiếng Việt")
 *  - Thêm thương hiệu & danh mục mới
 *  - Thêm sản phẩm mới kèm ảnh thật (picsum.photos), một số có phân loại màu
 *  - Thêm đánh giá (reviews) demo cho sản phẩm
 *  - Thêm đơn hàng demo cho user minh@test.com (đã giao / đang giao / đã hủy)
 */
import 'dotenv/config';
import bcrypt from 'bcrypt';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

const IMG = (seed: string) => `https://picsum.photos/seed/${seed}/640/640`;

// ── Dữ liệu catalog mới ────────────────────────────────────────────────

const NEW_BRANDS = [
  { code: 'APPLE', name: 'Apple', country: 'Mỹ' },
  { code: 'SAMSUNG', name: 'Samsung', country: 'Hàn Quốc' },
  { code: 'XIAOMI', name: 'Xiaomi', country: 'Trung Quốc' },
  { code: 'SONY', name: 'Sony', country: 'Nhật Bản' },
  { code: 'LG', name: 'LG', country: 'Hàn Quốc' },
  { code: 'DELL', name: 'Dell', country: 'Mỹ' },
  { code: 'ASUS', name: 'ASUS', country: 'Đài Loan' },
  { code: 'HP', name: 'HP', country: 'Mỹ' },
  { code: 'HUAWEI', name: 'Huawei', country: 'Trung Quốc' },
  { code: 'OPPO', name: 'OPPO', country: 'Trung Quốc' },
  { code: 'REALME', name: 'Realme', country: 'Trung Quốc' },
  { code: 'JBL', name: 'JBL', country: 'Mỹ' },
  { code: 'LOGITECH', name: 'Logitech', country: 'Thụy Sĩ' },
  { code: 'BOSE', name: 'Bose', country: 'Mỹ' },
  { code: 'CANON', name: 'Canon', country: 'Nhật Bản' },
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
  { code: 'CHARGER', name: 'Sạc dự phòng' },
  { code: 'CAMERA', name: 'Camera' },
  { code: 'SMART-HOME', name: 'Thiết bị thông minh' },
] as const;

interface NewProductSpec {
  brand: string;
  category: string;
  name: string;
  basePrice: number;
  discountPct: number; // 0-80
  stock: number;
  colors?: string[]; // nếu có -> tạo variant Màu + SKU theo màu
  description: string;
}

const NEW_PRODUCTS: NewProductSpec[] = [
  // ── Điện thoại ──
  { brand: 'APPLE', category: 'PHONE', name: 'iPhone 16 Pro Max 256GB', basePrice: 37990000, discountPct: 5, stock: 12, colors: ['Titan tự nhiên', 'Titan sa mạc'], description: 'iPhone 16 Pro Max — chip A18 Pro, camera 48MP, pin cả ngày. Hàng chính hãng VN/A, bảo hành 12 tháng.' },
  { brand: 'SAMSUNG', category: 'PHONE', name: 'Galaxy S25 Ultra 512GB', basePrice: 32990000, discountPct: 8, stock: 10, colors: ['Xanh Titan', 'Đen Titan'], description: 'Galaxy S25 Ultra — Galaxy AI, bút S Pen, camera 200MP. Bảo hành chính hãng 12 tháng.' },
  { brand: 'XIAOMI', category: 'PHONE', name: 'Xiaomi 15 Pro 512GB', basePrice: 18990000, discountPct: 10, stock: 15, colors: ['Trắng', 'Đen'], description: 'Xiaomi 15 Pro — Snapdragon 8 Elite, camera Leica, sạc nhanh 90W.' },
  { brand: 'OPPO', category: 'PHONE', name: 'OPPO Find X8 Pro', basePrice: 24990000, discountPct: 12, stock: 8, colors: ['Đen', 'Trắng ngọc'], description: 'OPPO Find X8 Pro — camera Hasselblad, Dimensity 9400, sạc 100W.' },
  { brand: 'HUAWEI', category: 'PHONE', name: 'Huawei Pura 70 Ultra', basePrice: 27990000, discountPct: 15, stock: 6, colors: ['Đen', 'Bạc'], description: 'Huawei Pura 70 Ultra — camera siêu zoom 50MP, màn hình LTPO 120Hz.' },
  { brand: 'REALME', category: 'PHONE', name: 'Realme GT 7 Pro', basePrice: 13990000, discountPct: 20, stock: 18, colors: ['Xám', 'Xanh'], description: 'Realme GT 7 Pro — Snapdragon 8 Elite, pin 6500mAh, sạc 120W.' },

  // ── Laptop ──
  { brand: 'DELL', category: 'LAPTOP', name: 'Dell XPS 14 9440', basePrice: 38990000, discountPct: 7, stock: 6, description: 'Dell XPS 14 — Ultra 7 155H, RAM 32GB, SSD 1TB, màn hình OLED 3.2K.' },
  { brand: 'ASUS', category: 'LAPTOP', name: 'ASUS ROG Zephyrus G16', basePrice: 45990000, discountPct: 10, stock: 5, description: 'ROG Zephyrus G16 — RTX 4070, Core Ultra 9, màn hình OLED 240Hz.' },
  { brand: 'HP', category: 'LAPTOP', name: 'HP Spectre x360 14', basePrice: 33990000, discountPct: 6, stock: 7, description: 'HP Spectre x360 14 — Ultra 7, cảm ứng 2.8K OLED, bản lề xoay 360°.' },
  { brand: 'SAMSUNG', category: 'LAPTOP', name: 'Galaxy Book4 Ultra', basePrice: 41990000, discountPct: 9, stock: 4, description: 'Galaxy Book4 Ultra — Core Ultra 9, RTX 4070, màn hình AMOLED 3K.' },

  // ── Máy tính bảng ──
  { brand: 'APPLE', category: 'TABLET', name: 'iPad Pro M4 13 inch', basePrice: 32990000, discountPct: 5, stock: 9, colors: ['Bạc', 'Đen không gian'], description: 'iPad Pro M4 — chip M4, màn hình Ultra Retina XDR Tandem OLED, hỗ trợ Apple Pencil Pro.' },
  { brand: 'SAMSUNG', category: 'TABLET', name: 'Galaxy Tab S10 Ultra', basePrice: 27990000, discountPct: 10, stock: 7, colors: ['Xám', 'Bạc'], description: 'Galaxy Tab S10 Ultra — màn hình 14.6" Dynamic AMOLED 2X, bút S Pen đi kèm.' },
  { brand: 'XIAOMI', category: 'TABLET', name: 'Xiaomi Pad 7 Pro', basePrice: 9990000, discountPct: 15, stock: 20, description: 'Xiaomi Pad 7 Pro — Snapdragon 8s Gen 3, màn hình 11.2" 144Hz, pin 8850mAh.' },
  { brand: 'HUAWEI', category: 'TABLET', name: 'MatePad Pro 13.2', basePrice: 18990000, discountPct: 12, stock: 5, description: 'MatePad Pro 13.2 — màn hình OLED 144Hz, HarmonyOS, bút M-Pencil.' },

  // ── Tai nghe ──
  { brand: 'BOSE', category: 'HEADPHONE', name: 'Bose QuietComfort Ultra', basePrice: 9490000, discountPct: 12, stock: 14, colors: ['Đen', 'Trắng'], description: 'Tai nghe chụp tai Bose QuietComfort Ultra — chống ồn chủ động tốt nhất, âm thanh Immersive Audio.' },
  { brand: 'JBL', category: 'HEADPHONE', name: 'JBL Tune 770NC', basePrice: 2190000, discountPct: 25, stock: 30, colors: ['Đen', 'Xanh', 'Trắng'], description: 'Tai nghe JBL Tune 770NC — chống ồn chủ động, pin 70 giờ, sạc nhanh.' },
  { brand: 'SAMSUNG', category: 'HEADPHONE', name: 'Galaxy Buds3 Pro', basePrice: 4990000, discountPct: 10, stock: 16, description: 'Galaxy Buds3 Pro — ANC 2 chiều, âm thanh 24bit/96kHz, thiết kế hoàn toàn mới.' },
  { brand: 'SONY', category: 'HEADPHONE', name: 'Sony WH-1000XM6', basePrice: 10490000, discountPct: 8, stock: 11, description: 'Tai nghe Sony WH-1000XM6 — chống ồn tiên tiến nhất, 30 giờ pin, đa điểm.' },

  // ── Đồng hồ thông minh ──
  { brand: 'APPLE', category: 'SMARTWATCH', name: 'Apple Watch Ultra 2', basePrice: 22990000, discountPct: 6, stock: 8, colors: ['Titan tự nhiên', 'Titan đen'], description: 'Apple Watch Ultra 2 — chip S9, độ sáng 3000 nits, chống nước 100m.' },
  { brand: 'SAMSUNG', category: 'SMARTWATCH', name: 'Galaxy Watch7 44mm', basePrice: 7490000, discountPct: 12, stock: 12, colors: ['Xanh', 'Bạc'], description: 'Galaxy Watch7 — Galaxy AI, theo dõi sức khỏe toàn diện, chống nước 5ATM.' },
  { brand: 'HUAWEI', category: 'SMARTWATCH', name: 'Huawei Watch GT 5 Pro', basePrice: 8990000, discountPct: 10, stock: 9, description: 'Huawei Watch GT 5 Pro — 14 ngày pin, vỏ titan, GPS đa băng tần.' },

  // ── Màn hình ──
  { brand: 'LG', category: 'MONITOR', name: 'LG UltraGear 27GS95QE', basePrice: 15990000, discountPct: 15, stock: 6, description: 'Màn hình LG 27" OLED 240Hz, 0.03ms, độ phủ màu 98.5% DCI-P3.' },
  { brand: 'SAMSUNG', category: 'MONITOR', name: 'Samsung Odyssey G8 OLED', basePrice: 19990000, discountPct: 10, stock: 5, description: 'Màn hình cong 34" OLED 175Hz, Smart TV tích hợp, độ phủ màu 99.3%.' },
  { brand: 'DELL', category: 'MONITOR', name: 'Dell UltraSharp U2724D', basePrice: 7990000, discountPct: 8, stock: 10, description: 'Màn hình Dell 27" IPS Black 120Hz, USB-C 90W, độ phủ 98% DCI-P3.' },

  // ── Bàn phím / Chuột ──
  { brand: 'LOGITECH', category: 'KEYBOARD', name: 'Logitech MX Mechanical Mini', basePrice: 2990000, discountPct: 15, stock: 25, description: 'Bàn phím cơ low-profile Logitech MX — kết nối đa thiết bị, pin 15 ngày.' },
  { brand: 'LOGITECH', category: 'MOUSE', name: 'Logitech MX Master 3S', basePrice: 2490000, discountPct: 12, stock: 28, description: 'Chuột MX Master 3S — cảm biến 8K DPI, cuộn MagSpeed, im lặng.' },
  { brand: 'LOGITECH', category: 'MOUSE', name: 'Logitech G502 X Plus', basePrice: 2790000, discountPct: 20, stock: 15, description: 'Chuột gaming G502 X Plus — LIGHTSPEED, RGB, cảm biến HERO 25K.' },

  // ── Loa ──
  { brand: 'JBL', category: 'SPEAKER', name: 'JBL Charge 6', basePrice: 3490000, discountPct: 10, stock: 20, colors: ['Đen', 'Xanh dương'], description: 'Loa Bluetooth JBL Charge 6 — 24 giờ phát, chuẩn IP68, sạc dự phòng.' },
  { brand: 'BOSE', category: 'SPEAKER', name: 'Bose SoundLink Flex', basePrice: 3490000, discountPct: 15, stock: 12, colors: ['Đen', 'Xanh'], description: 'Loa Bose SoundLink Flex — âm trầm sâu, chuẩn IP67, chống sốc.' },
  { brand: 'SONY', category: 'SPEAKER', name: 'Sony SRS-XB100', basePrice: 1390000, discountPct: 20, stock: 30, description: 'Loa Sony SRS-XB100 — bass EXTRA BASS, 16 giờ pin, chống nước IP67.' },

  // ── Sạc dự phòng ──
  { brand: 'XIAOMI', category: 'CHARGER', name: 'Xiaomi Power Bank 20000mAh 50W', basePrice: 1290000, discountPct: 10, stock: 40, description: 'Sạc dự phòng Xiaomi 20000mAh — sạc nhanh 50W, 2 cổng USB-C.' },
  { brand: 'REALME', category: 'CHARGER', name: 'Realme 33W Power Bank 10000mAh', basePrice: 599000, discountPct: 15, stock: 45, description: 'Sạc dự phòng Realme 33W — siêu nhẹ, sạc nhanh, cổng Type-C.' },

  // ── Camera ──
  { brand: 'SONY', category: 'CAMERA', name: 'Sony Alpha A7 IV', basePrice: 47990000, discountPct: 5, stock: 4, description: 'Máy ảnh Sony A7 IV — full-frame 33MP, quay 4K60, lấy nét AI.' },
  { brand: 'CANON', category: 'CAMERA', name: 'Canon EOS R6 Mark II', basePrice: 42990000, discountPct: 8, stock: 3, description: 'Canon EOS R6 Mark II — full-frame 24.2MP, quay 4K60, chống rung 8 stops.' },

  // ── Thiết bị thông minh ──
  { brand: 'XIAOMI', category: 'SMART-HOME', name: 'Xiaomi Robot Vacuum S20+', basePrice: 8990000, discountPct: 20, stock: 14, description: 'Robot hút bụi Xiaomi S20+ — lau nhà, hút mạnh 8000Pa, bản đồ laser.' },
  { brand: 'HUAWEI', category: 'SMART-HOME', name: 'Huawei Vision Smart Screen S5', basePrice: 10990000, discountPct: 10, stock: 6, description: 'TV Huawei Vision S5 55" — màn hình 4K 120Hz, HarmonyOS, loa 40W.' },
];

// ── Đánh giá demo ──────────────────────────────────────────────────────

const REVIEW_SEEDS = [
  { minRating: 4, maxRating: 5, content: ['Hàng chính hãng, đóng gói chắc chắn, giao hàng nhanh. Rất hài lòng!', 'Chất lượng tốt đúng như mô tả, giá hợp lý. Sẽ ủng hộ shop tiếp.', 'Sản phẩm đẹp, hoạt động ổn định sau 2 tuần dùng. Đáng tiền.', 'Shop tư vấn nhiệt tình, hàng chuẩn. 5 sao!'] },
  { minRating: 3, maxRating: 4, content: ['Sản phẩm ổn, đóng gói kỹ, nhưng giao hơi chậm một chút.', 'Chất lượng tốt, giá hơi cao so với mặt bằng chung.', 'Dùng ổn, chưa thấy vấn đề gì. 4 sao khuyến khích.'] },
  { minRating: 1, maxRating: 3, content: ['Không như mong đợi, chất lượng ở mức trung bình.', 'Giao hàng lâu, sản phẩm bị lỗi nhỏ ở phụ kiện đi kèm.', 'Tạm được, cần cải thiện đóng gói.'] },
] as const;

async function main() {
  // 1) Sửa lỗi font tên ngôn ngữ
  const langVi = await prisma.language.findFirst({ where: { code: 'vi' } });
  const langEn = await prisma.language.findFirst({ where: { code: 'en' } });
  if (langVi && langVi.name !== 'Tiếng Việt') {
    await prisma.language.update({ where: { id: langVi.id }, data: { name: 'Tiếng Việt' } });
  }
  if (langEn && langEn.name !== 'English') {
    await prisma.language.update({ where: { id: langEn.id }, data: { name: 'English' } });
  }
  console.log('✓ Đã chuẩn hóa tên ngôn ngữ');

  // 2) Thương hiệu mới (bỏ qua nếu đã có)
  // Map theo CODE (dùng trong NEW_PRODUCTS) để tránh phụ thuộc tên bản dịch
  const BRAND_CODE_BY_NAME: Record<string, string> = {
    apple: 'APPLE', samsung: 'SAMSUNG', xiaomi: 'XIAOMI', sony: 'SONY', lg: 'LG',
    dell: 'DELL', asus: 'ASUS', hp: 'HP', huawei: 'HUAWEI', oppo: 'OPPO',
    realme: 'REALME', jbl: 'JBL', logitech: 'LOGITECH', bose: 'BOSE', canon: 'CANON',
  };
  const brandMap = new Map<string, number>(); // code -> id
  const existingBrands = await prisma.brand.findMany({ include: { translations: true } });
  for (const b of existingBrands) {
    const name = b.translations[0]?.name;
    if (!name) continue;
    const code = BRAND_CODE_BY_NAME[name.toLowerCase()] ?? name.toUpperCase();
    brandMap.set(code, b.id);
  }
  for (const spec of NEW_BRANDS) {
    if (brandMap.has(spec.code)) continue;
    const brand = await prisma.brand.create({
      data: {
        logo: IMG(`brand-${spec.code}`),
        translations: {
          create: [
            { languageId: langVi!.id, name: spec.name, description: spec.country },
            ...(langEn ? [{ languageId: langEn.id, name: spec.name, description: spec.country }] : []),
          ],
        },
      },
    });
    brandMap.set(spec.code, brand.id);
  }
  console.log(`✓ Thương hiệu: ${brandMap.size} thương hiệu sẵn sàng`);

  // 3) Danh mục mới — map theo CODE tương ứng
  const CATEGORY_CODE_BY_NAME: Record<string, string> = {
    'điện thoại': 'PHONE', laptop: 'LAPTOP', 'tai nghe': 'HEADPHONE',
    'đồng hồ thông minh': 'SMARTWATCH', 'phụ kiện': 'ACCESSORY',
  };
  const categoryMap = new Map<string, number>(); // code -> id
  const existingCategories = await prisma.category.findMany({ include: { translations: true } });
  for (const c of existingCategories) {
    const name = c.translations[0]?.name;
    if (!name) continue;
    const code = CATEGORY_CODE_BY_NAME[name.toLowerCase()] ?? name.toUpperCase().replace(/\s+/g, '-');
    categoryMap.set(code, c.id);
  }
  for (const spec of NEW_CATEGORIES) {
    if (categoryMap.has(spec.code)) continue;
    const category = await prisma.category.create({
      data: {
        translations: {
          create: [
            { languageId: langVi!.id, name: spec.name, description: '' },
            ...(langEn ? [{ languageId: langEn.id, name: spec.name, description: '' }] : []),
          ],
        },
      },
    });
    categoryMap.set(spec.code, category.id);
  }
  console.log(`✓ Danh mục: ${categoryMap.size} danh mục sẵn sàng`);

  // 4) Sản phẩm mới
  const existingSkus = new Set(
    (await prisma.product.findMany({ select: { sku: true } })).map((p) => p.sku),
  );
  const createdProductIds: number[] = [];

  for (const spec of NEW_PRODUCTS) {
    const brandId = brandMap.get(spec.brand);
    const categoryId = categoryMap.get(spec.category);
    if (!brandId || !categoryId) {
      console.warn(`  Bỏ qua ${spec.name} — thiếu brand/category`);
      continue;
    }

    const discount = spec.discountPct / 100;
    const virtualPrice = Math.round((spec.basePrice * (1 - discount)) / 1000) * 1000;
    // SKU code ổn định theo tên sản phẩm → chạy lại seed không tạo trùng
    const slug = spec.name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 24);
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

    // Tạo sản phẩm + variant + sku trong transaction
    const product = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          basePrice: spec.basePrice,
          virtualPrice,
          sku: skuCode,
          isPublic: true,
          moderationStatus: 'APPROVED',
          brand: { connect: { id: brandId } },
          translations: {
            create: [
              { languageId: langVi!.id, name: spec.name, description: spec.description },
              ...(langEn ? [{ languageId: langEn.id, name: spec.name, description: spec.description }] : []),
            ],
          },
          categories: { create: [{ categoryId }] },
        },
      });

      if (variantsData) {
        const createdVariants: { variant: { id: number }; optionIdMap: Map<string, number> }[] = [];
        for (const v of variantsData) {
          const variant = await tx.variant.create({
            data: {
              name: v.name,
              productId: p.id,
              options: { create: v.options.create.map((o) => ({ value: o.value })) },
            },
            include: { options: true },
          });
          const optionIdMap = new Map<string, number>();
          for (const o of variant.options) optionIdMap.set(o.value, o.id);
          createdVariants.push({ variant: { id: variant.id }, optionIdMap });
        }

        for (const color of colors!) {
          const colorIndex = colors!.indexOf(color);
          const sku = await tx.sKU.create({
            data: {
              value: `${spec.name}-${color}`,
              price: virtualPrice,
              stock: Math.max(1, spec.stock - colorIndex),
              images: [IMG(`${skuCode}-${colorIndex}`), IMG(`${skuCode}-${colorIndex}-b`)],
              productId: p.id,
            },
          });
          for (const { optionIdMap } of createdVariants) {
            const optionId = optionIdMap.get(color);
            if (optionId) {
              await tx.skusVariantOption.create({
                data: { skuId: sku.id, variantOptionId: optionId },
              });
            }
          }
        }
      } else {
        await tx.sKU.create({
          data: {
            value: 'Mặc định',
            price: virtualPrice,
            stock: spec.stock,
            images: [IMG(skuCode), IMG(`${skuCode}-b`)],
            productId: p.id,
          },
        });
      }

      return p;
    });

    createdProductIds.push(product.id);
    console.log(`  + ${spec.name} (${skuCode})`);
  }
  console.log(`✓ Sản phẩm: thêm ${createdProductIds.length} sản phẩm mới`);

  // 5) Seller demo
  const sellerRole = await prisma.role.findFirst({ where: { name: 'SELLER' } });
  const userRole = await prisma.role.findFirst({ where: { name: 'USER' } });
  const hash = await bcrypt.hash('123456', 10);
  let seller = await prisma.user.findFirst({ where: { email: 'seller@test.com' } });
  if (!seller && sellerRole) {
    seller = await prisma.user.create({
      data: { email: 'seller@test.com', password: hash, name: 'Shop Minh Tech', phoneNumber: '0900000003', roleId: sellerRole.id },
    });
    console.log('✓ Tạo seller@test.com / 123456');
  }

  // Gán catalog demo cho seller để luồng cửa hàng, đơn và dashboard có chủ sở hữu.
  if (seller) {
    const sellerProducts = createdProductIds;
    await prisma.product.updateMany({
      where: { id: { in: sellerProducts } },
      data: { createdById: seller.id },
    });
    const adopted = await prisma.product.updateMany({
      where: { createdById: null, deletedAt: null },
      data: { createdById: seller.id },
    });
    console.log(`✓ Gán ${sellerProducts.length + adopted.count} sản phẩm cho seller`);
  }

  // 6) Đánh giá demo — xóa sạch review của sản phẩm live rồi tạo lại
  //    theo PRNG cố định → mỗi lần chạy đều cho cùng một bộ dữ liệu.
  const reviewUsers = await prisma.user.findMany({
    where: { roleId: userRole?.id },
    select: { id: true },
  });
  const allProducts = await prisma.product.findMany({
    where: { isPublic: true, deletedAt: null },
    select: { id: true },
  });
  await prisma.review.deleteMany({
    where: { product: { deletedAt: null } },
  });

  let reviewCount = 0;
  if (reviewUsers.length > 0 && allProducts.length > 0) {
    const rng = mulberry32(42);
    const used = new Set<string>();
    for (const product of allProducts) {
      const n = Math.floor(rng() * 4); // 0..3 reviews mỗi sản phẩm
      for (let i = 0; i < n; i++) {
        const user = reviewUsers[Math.floor(rng() * reviewUsers.length)];
        const key = `${product.id}:${user.id}`;
        if (used.has(key)) continue;
        used.add(key);
        const bucket = REVIEW_SEEDS[Math.floor(rng() * REVIEW_SEEDS.length)];
        const rating = bucket.minRating + Math.floor(rng() * (bucket.maxRating - bucket.minRating + 1));
        const content = bucket.content[Math.floor(rng() * bucket.content.length)];
        const ageDays = Math.floor(rng() * 30) + 1;
        await prisma.review.create({
          data: {
            productId: product.id,
            userId: user.id,
            rating,
            content,
            createdAt: new Date(Date.now() - ageDays * 86400000),
            updatedAt: new Date(Date.now() - ageDays * 86400000),
          },
        });
        reviewCount += 1;
      }
    }
  }
  console.log(`✓ Reviews: ${reviewCount} đánh giá (tái tạo ổn định)`);

  // 7) Đơn hàng demo cho minh@test.com
  const demoUser = await prisma.user.findFirst({ where: { email: 'minh@test.com' } });
  if (demoUser) {
    const skus = await prisma.sKU.findMany({
      where: { deletedAt: null },
      include: { product: { include: { translations: true } } },
      take: 30,
      orderBy: { id: 'asc' },
    });
    const deliveredOrders = await prisma.order.count({
      where: { userId: demoUser.id, status: 'DELIVERED' },
    });
    if (deliveredOrders > 0) {
      console.log('• Bỏ qua đơn hàng demo (đã có đơn đã giao)');
    } else if (skus.length < 8) {
      console.log('• Bỏ qua đơn hàng demo (thiếu SKU)');
    } else {
      const demoOrders = [
        { status: 'DELIVERED', itemCount: 3, daysAgo: 18, offset: 0 },
        { status: 'DELIVERED', itemCount: 2, daysAgo: 9, offset: 5 },
        { status: 'PENDING_DELIVERY', itemCount: 2, daysAgo: 3, offset: 8 },
        { status: 'PENDING_CONFIRMATION', itemCount: 1, daysAgo: 0, offset: 11 },
        { status: 'CANCELLED', itemCount: 2, daysAgo: 6, offset: 14 },
      ] as const;

      for (const o of demoOrders) {
        const picked = skus.slice(o.offset, o.offset + o.itemCount);
        const createdAt = new Date(Date.now() - o.daysAgo * 86400000);
        await prisma.order.create({
          data: {
            userId: demoUser.id,
            status: o.status,
            createdAt,
            updatedAt: createdAt,
            snapshots: {
              create: picked.map((sku, idx) => ({
                productName: sku.product.translations[0]?.name ?? sku.product.sku,
                price: sku.price,
                images: sku.images as Prisma.InputJsonValue,
                skuValue: sku.value,
                skuId: sku.id,
                createdAt: new Date(createdAt.getTime() + idx * 60000),
              })),
            },
          },
        });
        // Giảm stock tương ứng (trừ đơn đã hủy)
        if (o.status !== 'CANCELLED') {
          for (const sku of picked) {
            await prisma.sKU.update({
              where: { id: sku.id },
              data: { stock: { decrement: 1 } },
            });
          }
        }
        console.log(`  + Đơn ${o.status} (${o.itemCount} món)`);
      }
      console.log('✓ Đơn hàng demo đã tạo cho minh@test.com');
    }
  }

  // 8) Đơn hàng lịch sử demo — làm giàu biểu đồ doanh thu (không đụng stock)
  const orderCount = await prisma.order.count();
  if (orderCount < 25) {
    const demoUsers = await prisma.user.findMany({
      where: { roleId: userRole?.id },
      select: { id: true, name: true, email: true },
    });
    const skus = await prisma.sKU.findMany({
      where: { deletedAt: null, product: { deletedAt: null } },
      include: { product: { include: { translations: true } } },
    });
    const rng2 = mulberry32(2026);
    const statuses = [
      'DELIVERED',
      'DELIVERED',
      'DELIVERED',
      'PENDING_DELIVERY',
      'PENDING_PICKUP',
      'CANCELLED',
    ] as const;
    let created = 0;
    if (demoUsers.length > 0 && skus.length > 0) {
      for (let i = 0; i < 48; i++) {
        const user = demoUsers[Math.floor(rng2() * demoUsers.length)];
        const itemCount = 1 + Math.floor(rng2() * 3);
        const picked: typeof skus = [];
        for (let j = 0; j < itemCount; j++) {
          picked.push(skus[Math.floor(rng2() * skus.length)]);
        }
        const status = statuses[Math.floor(rng2() * statuses.length)];
        const daysAgo = Math.floor(rng2() * 13);
        const createdAt = new Date(
          Date.now() - daysAgo * 86400000 - Math.floor(rng2() * 8) * 3600000,
        );
        await prisma.order.create({
          data: {
            userId: user.id,
            status,
            createdAt,
            updatedAt: createdAt,
            shippingName: user.name,
            shippingPhone: '09' + String(10000000 + Math.floor(rng2() * 89999999)),
            shippingAddress: `Đường ${Math.floor(rng2() * 500) + 1}, Quận ${
              1 + Math.floor(rng2() * 12)
            }, TP.HCM`,
            snapshots: {
              create: picked.map((sku, idx) => ({
                productName: sku.product.translations[0]?.name ?? sku.product.sku,
                price: sku.price,
                images: sku.images as Prisma.InputJsonValue,
                skuValue: sku.value,
                quantity: 1 + Math.floor(rng2() * 2),
                skuId: sku.id,
                createdAt: new Date(createdAt.getTime() + idx * 60000),
              })),
            },
          },
        });
        created += 1;
      }
    }
    console.log(`✓ Đơn lịch sử: thêm ${created} đơn demo`);
  } else {
    console.log('• Bỏ qua đơn lịch sử (đã đủ dữ liệu)');
  }

  // 9) Tạo permission review / order:updateStatus (nếu chưa có) + gán cho roles
  const extraPermissions = [
    { name: 'review:read', description: 'Xem đánh giá sản phẩm', path: '/products/:id/reviews', method: 'GET' },
    { name: 'review:create', description: 'Tạo đánh giá sản phẩm', path: '/products/:id/reviews', method: 'POST' },
    { name: 'review:delete', description: 'Xóa đánh giá', path: '/reviews/:id', method: 'DELETE' },
    { name: 'order:updateStatus', description: 'Cập nhật trạng thái đơn hàng', path: '/orders/:id/status', method: 'PATCH' },
    { name: 'wishlist:read', description: 'Xem danh sách yêu thích', path: '/wishlist', method: 'GET' },
    { name: 'wishlist:create', description: 'Thêm vào yêu thích', path: '/wishlist/:productId', method: 'POST' },
    { name: 'wishlist:delete', description: 'Xóa khỏi yêu thích', path: '/wishlist/:productId', method: 'DELETE' },
  ];
  await prisma.permission.createMany({ data: extraPermissions, skipDuplicates: true });
  console.log('✓ Permission review/order được đảm bảo');

  const reviewPermissions = await prisma.permission.findMany({
    where: { name: { startsWith: 'review:' } },
  });
  const adminRole = await prisma.role.findFirst({ where: { name: 'ADMIN' } });
  const userRoleObj = await prisma.role.findFirst({ where: { name: 'USER' } });
  const sellerRoleObj = await prisma.role.findFirst({ where: { name: 'SELLER' } });
  if (adminRole) {
    const adminPerms = await prisma.permission.findMany({
      where: { deletedAt: null },
    });
    await prisma.permissionsRole.createMany({
      data: adminPerms.map((p) => ({ roleId: adminRole.id, permissionId: p.id })),
      skipDuplicates: true,
    });
  }
  if (userRoleObj) {
    const userPerms = await prisma.permission.findMany({
      where: {
        OR: [
          { name: { startsWith: 'cart:' } },
          { name: { startsWith: 'order:' } },
          { name: { startsWith: 'review:' } },
          { name: { startsWith: 'wishlist:' } },
        ],
        deletedAt: null,
      },
    });
    await prisma.permissionsRole.createMany({
      data: userPerms.map((p) => ({ roleId: userRoleObj.id, permissionId: p.id })),
      skipDuplicates: true,
    });
  }
  if (sellerRoleObj) {
    const sellerPerms = await prisma.permission.findMany({
      where: {
        name: {
          in: [
            'order:read',
            'order:updateStatus',
            'review:read',
            'wishlist:read',
            'wishlist:create',
            'wishlist:delete',
          ],
        },
      },
    });
    await prisma.permissionsRole.createMany({
      data: sellerPerms.map((p) => ({ roleId: sellerRoleObj.id, permissionId: p.id })),
      skipDuplicates: true,
    });
  }

  console.log('✅ Seed demo hoàn tất');
}

/** PRNG nhỏ, ổn định để seed có kết quả lặp lại. */
function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
