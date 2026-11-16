import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';
import { buildVariants } from './lib/variants.js';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

interface VariantDef {
  name: string;
  options: string[];
}

interface SkuCombination {
  value: string;
  priceDelta: number; // chênh lệch giá so với basePrice
  stock: number;
  imageIndices?: number[]; // chỉ số ảnh trong product images
  options: { variantName: string; optionValue: string }[];
}

interface ProductVariantConfig {
  variants: VariantDef[];
  buildSkus: (basePrice: number, availableImages: string[]) => SkuCombination[];
}

// Hàm hỗ trợ tạo ảnh an toàn
function pickImages(
  images: string[],
  indices: number[],
  fallback: string[],
): string[] {
  if (!images || images.length === 0) return fallback;
  const result: string[] = [];
  for (const idx of indices) {
    if (images[idx]) result.push(images[idx]);
  }
  return result.length > 0 ? result : images;
}

// ── CẤU HÌNH TỪNG LOẠI SẢN PHẨM ──────────────────────────────────────────────

// 1. Thời trang nữ (Đầm, Áo dài, Váy)
const femaleFashionConfig: ProductVariantConfig = {
  variants: [
    { name: 'Màu sắc', options: ['Đỏ Rượu Burgundy', 'Xanh Midnight Navy'] },
    {
      name: 'Kích cỡ',
      options: [
        'Size S (42 - 49kg)',
        'Size M (50 - 56kg)',
        'Size L (57 - 64kg)',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const colors = [
      { name: 'Đỏ Rượu Burgundy', imgs: [0, 1] },
      { name: 'Xanh Midnight Navy', imgs: [2, 3] },
    ];
    const sizes = [
      { name: 'Size S (42 - 49kg)', delta: 0, stock: 18 },
      { name: 'Size M (50 - 56kg)', delta: 0, stock: 25 },
      { name: 'Size L (57 - 64kg)', delta: 50000, stock: 12 },
    ];

    for (const c of colors) {
      for (const s of sizes) {
        combinations.push({
          value: `${c.name} / ${s.name}`,
          priceDelta: s.delta,
          stock: s.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Màu sắc', optionValue: c.name },
            { variantName: 'Kích cỡ', optionValue: s.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// 2. Áo dài tơ tằm
const aodaiConfig: ProductVariantConfig = {
  variants: [
    { name: 'Màu sắc', options: ['Vàng Champagne', 'Be Ngà Ánh Kim'] },
    { name: 'Kích cỡ', options: ['Size S', 'Size M', 'Size L'] },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const colors = [
      { name: 'Vàng Champagne', imgs: [0, 1] },
      { name: 'Be Ngà Ánh Kim', imgs: [2, 3] },
    ];
    const sizes = [
      { name: 'Size S', delta: 0, stock: 20 },
      { name: 'Size M', delta: 0, stock: 22 },
      { name: 'Size L', delta: 0, stock: 15 },
    ];
    for (const c of colors) {
      for (const s of sizes) {
        combinations.push({
          value: `${c.name} / ${s.name}`,
          priceDelta: s.delta,
          stock: s.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Màu sắc', optionValue: c.name },
            { variantName: 'Kích cỡ', optionValue: s.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// 3. Áo thun nam / Polo
const tshirtConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Màu sắc',
      options: ['Đen Onyx', 'Trắng Ngà Pure White', 'Xám Tiêu Heather'],
    },
    { name: 'Kích cỡ', options: ['Size S', 'Size M', 'Size L', 'Size XL'] },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const colors = [
      { name: 'Đen Onyx', imgs: [0, 1] },
      { name: 'Trắng Ngà Pure White', imgs: [1, 2] },
      { name: 'Xám Tiêu Heather', imgs: [2, 3] },
    ];
    const sizes = [
      { name: 'Size S', delta: 0, stock: 25 },
      { name: 'Size M', delta: 0, stock: 35 },
      { name: 'Size L', delta: 0, stock: 30 },
      { name: 'Size XL', delta: 20000, stock: 15 },
    ];
    for (const c of colors) {
      for (const s of sizes) {
        combinations.push({
          value: `${c.name} / ${s.name}`,
          priceDelta: s.delta,
          stock: s.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Màu sắc', optionValue: c.name },
            { variantName: 'Kích cỡ', optionValue: s.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// 4. Quần tây Sartorial
const trousersConfig: ProductVariantConfig = {
  variants: [
    { name: 'Màu sắc', options: ['Xám Tro Than', 'Nâu Be Cổ Điển'] },
    {
      name: 'Vòng eo (Size)',
      options: [
        'Size 29 (Eo 74-76cm)',
        'Size 30 (Eo 77-79cm)',
        'Size 31 (Eo 80-82cm)',
        'Size 32 (Eo 83-86cm)',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const colors = [
      { name: 'Xám Tro Than', imgs: [0, 1] },
      { name: 'Nâu Be Cổ Điển', imgs: [1, 2] },
    ];
    const sizes = [
      { name: 'Size 29 (Eo 74-76cm)', delta: 0, stock: 12 },
      { name: 'Size 30 (Eo 77-79cm)', delta: 0, stock: 20 },
      { name: 'Size 31 (Eo 80-82cm)', delta: 0, stock: 18 },
      { name: 'Size 32 (Eo 83-86cm)', delta: 30000, stock: 10 },
    ];
    for (const c of colors) {
      for (const s of sizes) {
        combinations.push({
          value: `${c.name} / ${s.name}`,
          priceDelta: s.delta,
          stock: s.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Màu sắc', optionValue: c.name },
            { variantName: 'Vòng eo (Size)', optionValue: s.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// 5. Giày da thủ công (Oxford, Loafer, Chelsea)
const shoesConfig: ProductVariantConfig = {
  variants: [
    { name: 'Màu da', options: ['Nâu Cigar Nướng', 'Đen Tuxedo Bóng'] },
    {
      name: 'Cỡ giày (EU)',
      options: ['Size 39', 'Size 40', 'Size 41', 'Size 42', 'Size 43'],
    },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const colors = [
      { name: 'Nâu Cigar Nướng', imgs: [0, 1] },
      { name: 'Đen Tuxedo Bóng', imgs: [2, 3] },
    ];
    const sizes = [
      { name: 'Size 39', delta: 0, stock: 8 },
      { name: 'Size 40', delta: 0, stock: 15 },
      { name: 'Size 41', delta: 0, stock: 20 },
      { name: 'Size 42', delta: 0, stock: 18 },
      { name: 'Size 43', delta: 0, stock: 10 },
    ];
    for (const c of colors) {
      for (const s of sizes) {
        combinations.push({
          value: `${c.name} / ${s.name}`,
          priceDelta: s.delta,
          stock: s.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Màu da', optionValue: c.name },
            { variantName: 'Cỡ giày (EU)', optionValue: s.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// 6. Túi da Duffle / Balo
const bagConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Kích thước',
      options: [
        'Bản 48cm Cabin Size (Du lịch 2-3 ngày)',
        'Bản 54cm Mở Rộng (Công tác 4-5 ngày)',
      ],
    },
    { name: 'Màu da', options: ['Nâu Bò Pull-Up Vintage', 'Nâu Cà Phê Cháy'] },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const sizes = [
      { name: 'Bản 48cm Cabin Size (Du lịch 2-3 ngày)', delta: 0, stock: 16 },
      {
        name: 'Bản 54cm Mở Rộng (Công tác 4-5 ngày)',
        delta: 600000,
        stock: 12,
      },
    ];
    const colors = [
      { name: 'Nâu Bò Pull-Up Vintage', imgs: [0, 1] },
      { name: 'Nâu Cà Phê Cháy', imgs: [2, 3] },
    ];
    for (const s of sizes) {
      for (const c of colors) {
        combinations.push({
          value: `${s.name} / ${c.name}`,
          priceDelta: s.delta,
          stock: s.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Kích thước', optionValue: s.name },
            { variantName: 'Màu da', optionValue: c.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// 7. Nước hoa Niche (Santal & Amberwood)
const perfumeConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Dung tích',
      options: [
        'Chai Mini 10ml Dùng Thử',
        'Chai 50ml Tiêu Chuẩn',
        'Chai 100ml Extrait Fullbox',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Chai Mini 10ml Dùng Thử',
        priceDelta: -Math.round(basePrice * 0.7), // ~650k
        stock: 50,
        imageIndices: [0],
        options: [
          { variantName: 'Dung tích', optionValue: 'Chai Mini 10ml Dùng Thử' },
        ],
      },
      {
        value: 'Chai 50ml Tiêu Chuẩn',
        priceDelta: -Math.round(basePrice * 0.25), // ~1850k
        stock: 35,
        imageIndices: [1],
        options: [
          { variantName: 'Dung tích', optionValue: 'Chai 50ml Tiêu Chuẩn' },
        ],
      },
      {
        value: 'Chai 100ml Extrait Fullbox',
        priceDelta: 0, // full basePrice 2450k
        stock: 25,
        imageIndices: [2, 3],
        options: [
          {
            variantName: 'Dung tích',
            optionValue: 'Chai 100ml Extrait Fullbox',
          },
        ],
      },
    ];
  },
};

// 8. Serum dưỡng da 24K
const serumConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Dung tích',
      options: [
        'Chai 30ml Tiêu Chuẩn',
        'Chai 50ml Tiết Kiệm (Tặng kèm Sample 5ml)',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Chai 30ml Tiêu Chuẩn',
        priceDelta: 0,
        stock: 38,
        imageIndices: [0, 1],
        options: [
          { variantName: 'Dung tích', optionValue: 'Chai 30ml Tiêu Chuẩn' },
        ],
      },
      {
        value: 'Chai 50ml Tiết Kiệm (Tặng kèm Sample 5ml)',
        priceDelta: Math.round(basePrice * 0.45),
        stock: 22,
        imageIndices: [2, 3],
        options: [
          {
            variantName: 'Dung tích',
            optionValue: 'Chai 50ml Tiết Kiệm (Tặng kèm Sample 5ml)',
          },
        ],
      },
    ];
  },
};

// 9. Nến thơm
const candleConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Hương thơm & Trọng lượng',
      options: [
        'Hũ 180g (Oải Hương & Vanilla Pháp)',
        'Hũ 300g (Gỗ Đàn Hương & Hổ Phách)',
        'Set Quà Tặng 2 Hũ Mini 100g',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Hũ 180g (Oải Hương & Vanilla Pháp)',
        priceDelta: 0,
        stock: 30,
        imageIndices: [0, 1],
        options: [
          {
            variantName: 'Hương thơm & Trọng lượng',
            optionValue: 'Hũ 180g (Oải Hương & Vanilla Pháp)',
          },
        ],
      },
      {
        value: 'Hũ 300g (Gỗ Đàn Hương & Hổ Phách)',
        priceDelta: 350000,
        stock: 25,
        imageIndices: [1, 2],
        options: [
          {
            variantName: 'Hương thơm & Trọng lượng',
            optionValue: 'Hũ 300g (Gỗ Đàn Hương & Hổ Phách)',
          },
        ],
      },
      {
        value: 'Set Quà Tặng 2 Hũ Mini 100g',
        priceDelta: 150000,
        stock: 20,
        imageIndices: [0, 2],
        options: [
          {
            variantName: 'Hương thơm & Trọng lượng',
            optionValue: 'Set Quà Tặng 2 Hũ Mini 100g',
          },
        ],
      },
    ];
  },
};

// 10. Trà Đạo (Shan Tuyết, Trà Sen)
const teaConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Quy cách đóng gói',
      options: [
        'Hộp Thiếc 100g Thử Vị',
        'Hộp Gỗ Hương 250g Cao Cấp',
        'Bộ Quà Tặng Sơn Mài 500g Thượng Hạng',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Hộp Thiếc 100g Thử Vị',
        priceDelta: -Math.round(basePrice * 0.55),
        stock: 45,
        imageIndices: [0],
        options: [
          {
            variantName: 'Quy cách đóng gói',
            optionValue: 'Hộp Thiếc 100g Thử Vị',
          },
        ],
      },
      {
        value: 'Hộp Gỗ Hương 250g Cao Cấp',
        priceDelta: 0,
        stock: 35,
        imageIndices: [1],
        options: [
          {
            variantName: 'Quy cách đóng gói',
            optionValue: 'Hộp Gỗ Hương 250g Cao Cấp',
          },
        ],
      },
      {
        value: 'Bộ Quà Tặng Sơn Mài 500g Thượng Hạng',
        priceDelta: Math.round(basePrice * 0.8),
        stock: 18,
        imageIndices: [2],
        options: [
          {
            variantName: 'Quy cách đóng gói',
            optionValue: 'Bộ Quà Tặng Sơn Mài 500g Thượng Hạng',
          },
        ],
      },
    ];
  },
};

// 11. Bình gốm Wabi-Sabi
const ceramicConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Men gốm & Kích thước',
      options: [
        'Men Hỏa Biến Men Ngọc (Cao 26cm)',
        'Men Tro Nung Củi Cổ (Cao 32cm)',
        'Men Rêu Loang Nâu Trầm Độc Bản (Cao 38cm)',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Men Hỏa Biến Men Ngọc (Cao 26cm)',
        priceDelta: 0,
        stock: 15,
        imageIndices: [0, 1],
        options: [
          {
            variantName: 'Men gốm & Kích thước',
            optionValue: 'Men Hỏa Biến Men Ngọc (Cao 26cm)',
          },
        ],
      },
      {
        value: 'Men Tro Nung Củi Cổ (Cao 32cm)',
        priceDelta: 350000,
        stock: 12,
        imageIndices: [1, 2],
        options: [
          {
            variantName: 'Men gốm & Kích thước',
            optionValue: 'Men Tro Nung Củi Cổ (Cao 32cm)',
          },
        ],
      },
      {
        value: 'Men Rêu Loang Nâu Trầm Độc Bản (Cao 38cm)',
        priceDelta: 650000,
        stock: 8,
        imageIndices: [0, 2],
        options: [
          {
            variantName: 'Men gốm & Kích thước',
            optionValue: 'Men Rêu Loang Nâu Trầm Độc Bản (Cao 38cm)',
          },
        ],
      },
    ];
  },
};

// 12. Đèn sàn Travertine
const lampConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Phiên bản',
      options: [
        'Bản Để Bàn Làm Việc (Cao 38cm)',
        'Bản Trụ Đứng Phòng Khách (Cao 65cm)',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Bản Để Bàn Làm Việc (Cao 38cm)',
        priceDelta: 0,
        stock: 20,
        imageIndices: [0, 1],
        options: [
          {
            variantName: 'Phiên bản',
            optionValue: 'Bản Để Bàn Làm Việc (Cao 38cm)',
          },
        ],
      },
      {
        value: 'Bản Trụ Đứng Phòng Khách (Cao 65cm)',
        priceDelta: 2400000,
        stock: 10,
        imageIndices: [2],
        options: [
          {
            variantName: 'Phiên bản',
            optionValue: 'Bản Trụ Đứng Phòng Khách (Cao 65cm)',
          },
        ],
      },
    ];
  },
};

// 13. Bút ký Guilloché
const penConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Màu thân bút',
      options: [
        'Vàng Gold 24K Hoàng Gia',
        'Bạc Platinum Sang Trọng',
        'Đen Nhám Viền Vàng',
      ],
    },
    {
      name: 'Cỡ ngòi & Màu mực',
      options: ['Ngòi 0.5mm Mực Đen', 'Ngòi 0.7mm Mực Xanh'],
    },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const colors = [
      { name: 'Vàng Gold 24K Hoàng Gia', imgs: [0, 1] },
      { name: 'Bạc Platinum Sang Trọng', imgs: [1, 2] },
      { name: 'Đen Nhám Viền Vàng', imgs: [2, 3] },
    ];
    const tips = [
      { name: 'Ngòi 0.5mm Mực Đen', delta: 0, stock: 25 },
      { name: 'Ngòi 0.7mm Mực Xanh', delta: 0, stock: 20 },
    ];
    for (const c of colors) {
      for (const t of tips) {
        combinations.push({
          value: `${c.name} / ${t.name}`,
          priceDelta: t.delta,
          stock: t.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Màu thân bút', optionValue: c.name },
            { variantName: 'Cỡ ngòi & Màu mực', optionValue: t.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// 14. Kính mát Aviator
const glassesConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Màu tròng kính',
      options: [
        'Tròng Đen Khói Chống UV400',
        'Tròng Xanh Rêu Polarized',
        'Tròng Tráng Gương Ánh Bạc',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Tròng Đen Khói Chống UV400',
        priceDelta: 0,
        stock: 25,
        imageIndices: [0, 1],
        options: [
          {
            variantName: 'Màu tròng kính',
            optionValue: 'Tròng Đen Khói Chống UV400',
          },
        ],
      },
      {
        value: 'Tròng Xanh Rêu Polarized',
        priceDelta: 100000,
        stock: 18,
        imageIndices: [1, 2],
        options: [
          {
            variantName: 'Màu tròng kính',
            optionValue: 'Tròng Xanh Rêu Polarized',
          },
        ],
      },
      {
        value: 'Tròng Tráng Gương Ánh Bạc',
        priceDelta: 150000,
        stock: 12,
        imageIndices: [2, 3],
        options: [
          {
            variantName: 'Màu tròng kính',
            optionValue: 'Tròng Tráng Gương Ánh Bạc',
          },
        ],
      },
    ];
  },
};

// 15. Đồng hồ Automatic
const watchConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Mặt số & Dây đeo',
      options: [
        'Mặt Trắng Dây Da Nâu Cá Sấu',
        'Mặt Đen Dây Thép 316L',
        'Mặt Xanh Sunray Dây Da Đen',
      ],
    },
  ],
  buildSkus: (basePrice, images) => {
    return [
      {
        value: 'Mặt Trắng Dây Da Nâu Cá Sấu',
        priceDelta: 0,
        stock: 15,
        imageIndices: [0, 1],
        options: [
          {
            variantName: 'Mặt số & Dây đeo',
            optionValue: 'Mặt Trắng Dây Da Nâu Cá Sấu',
          },
        ],
      },
      {
        value: 'Mặt Đen Dây Thép 316L',
        priceDelta: 500000,
        stock: 12,
        imageIndices: [2, 3],
        options: [
          {
            variantName: 'Mặt số & Dây đeo',
            optionValue: 'Mặt Đen Dây Thép 316L',
          },
        ],
      },
      {
        value: 'Mặt Xanh Sunray Dây Da Đen',
        priceDelta: 200000,
        stock: 10,
        imageIndices: [1, 3],
        options: [
          {
            variantName: 'Mặt số & Dây đeo',
            optionValue: 'Mặt Xanh Sunray Dây Da Đen',
          },
        ],
      },
    ];
  },
};

// 16. Bao da Hộ Chiếu
const passportConfig: ProductVariantConfig = {
  variants: [
    {
      name: 'Màu da',
      options: ['Nâu Bò Cổ Điển', 'Nâu Đỏ Vintage', 'Xanh Rêu Sáp'],
    },
    {
      name: 'Dịch vụ khắc',
      options: ['Cờ Việt Nam Khắc Chìm', 'Cờ & Khắc Tên Theo Yêu Cầu'],
    },
  ],
  buildSkus: (basePrice, images) => {
    const combinations: SkuCombination[] = [];
    const colors = [
      { name: 'Nâu Bò Cổ Điển', imgs: [0, 1] },
      { name: 'Nâu Đỏ Vintage', imgs: [1, 2] },
      { name: 'Xanh Rêu Sáp', imgs: [2, 3] },
    ];
    const services = [
      { name: 'Cờ Việt Nam Khắc Chìm', delta: 0, stock: 30 },
      { name: 'Cờ & Khắc Tên Theo Yêu Cầu', delta: 50000, stock: 25 },
    ];
    for (const c of colors) {
      for (const s of services) {
        combinations.push({
          value: `${c.name} / ${s.name}`,
          priceDelta: s.delta,
          stock: s.stock,
          imageIndices: c.imgs,
          options: [
            { variantName: 'Màu da', optionValue: c.name },
            { variantName: 'Dịch vụ khắc', optionValue: s.name },
          ],
        });
      }
    }
    return combinations;
  },
};

// Template mặc định thông minh theo danh mục
function getDefaultConfigForProduct(
  name: string,
  category: string,
): ProductVariantConfig {
  const lowerName = name.toLowerCase();
  const lowerCat = category.toLowerCase();

  if (lowerName.includes('áo dài')) return aodaiConfig;
  if (
    lowerName.includes('đầm') ||
    lowerName.includes('váy') ||
    lowerName.includes('blazer') ||
    lowerName.includes('pijama') ||
    lowerName.includes('măng tô')
  ) {
    return femaleFashionConfig;
  }
  if (lowerName.includes('áo thun') || lowerName.includes('polo'))
    return tshirtConfig;
  if (
    lowerName.includes('quần tây') ||
    lowerName.includes('quần âu') ||
    lowerName.includes('kaki') ||
    lowerName.includes('denim')
  ) {
    return trousersConfig;
  }
  if (lowerName.includes('sơ mi')) {
    return {
      variants: [
        {
          name: 'Màu sắc',
          options: ['Trắng Tinh Khôi', 'Xanh Nhạt Baby Blue'],
        },
        {
          name: 'Kích cỡ',
          options: [
            'Size 38 (S)',
            'Size 39 (M)',
            'Size 40 (L)',
            'Size 41 (XL)',
          ],
        },
      ],
      buildSkus: (bp, imgs) => {
        const res: SkuCombination[] = [];
        for (const c of ['Trắng Tinh Khôi', 'Xanh Nhạt Baby Blue']) {
          for (const s of [
            'Size 38 (S)',
            'Size 39 (M)',
            'Size 40 (L)',
            'Size 41 (XL)',
          ]) {
            res.push({
              value: `${c} / ${s}`,
              priceDelta: 0,
              stock: 20,
              options: [
                { variantName: 'Màu sắc', optionValue: c },
                { variantName: 'Kích cỡ', optionValue: s },
              ],
            });
          }
        }
        return res;
      },
    };
  }
  if (
    lowerName.includes('giày') ||
    lowerName.includes('oxford') ||
    lowerName.includes('loafer') ||
    lowerName.includes('boots') ||
    lowerName.includes('derby')
  ) {
    return shoesConfig;
  }
  if (lowerName.includes('hộ chiếu') || lowerName.includes('passport'))
    return passportConfig;
  if (
    lowerName.includes('túi') ||
    lowerName.includes('duffle') ||
    lowerName.includes('balo') ||
    lowerName.includes('cặp')
  )
    return bagConfig;
  if (
    lowerName.includes('ví') ||
    lowerName.includes('thắt lưng') ||
    lowerName.includes('dây đồng hồ')
  ) {
    return {
      variants: [
        {
          name: 'Màu sắc da',
          options: [
            'Nâu Bò Pull-Up Vintage',
            'Nâu Chocolate Đậm',
            'Đen Tuyển Classic',
          ],
        },
      ],
      buildSkus: (bp, imgs) => [
        {
          value: 'Nâu Bò Pull-Up Vintage',
          priceDelta: 0,
          stock: 25,
          options: [
            {
              variantName: 'Màu sắc da',
              optionValue: 'Nâu Bò Pull-Up Vintage',
            },
          ],
        },
        {
          value: 'Nâu Chocolate Đậm',
          priceDelta: 0,
          stock: 20,
          options: [
            { variantName: 'Màu sắc da', optionValue: 'Nâu Chocolate Đậm' },
          ],
        },
        {
          value: 'Đen Tuyển Classic',
          priceDelta: 0,
          stock: 18,
          options: [
            { variantName: 'Màu sắc da', optionValue: 'Đen Tuyển Classic' },
          ],
        },
      ],
    };
  }
  if (lowerName.includes('nước hoa')) return perfumeConfig;
  if (
    lowerName.includes('serum') ||
    lowerName.includes('tinh chất') ||
    lowerName.includes('kem dưỡng')
  )
    return serumConfig;
  if (lowerName.includes('nến') || lowerName.includes('tinh dầu'))
    return candleConfig;
  if (lowerName.includes('trà') || lowerName.includes('tea')) return teaConfig;
  if (
    lowerName.includes('gốm') ||
    lowerName.includes('bình') ||
    lowerName.includes('chậu') ||
    lowerName.includes('bát') ||
    lowerName.includes('đĩa')
  ) {
    return ceramicConfig;
  }
  if (lowerName.includes('đèn')) return lampConfig;
  if (lowerName.includes('bút')) return penConfig;
  if (lowerName.includes('kính')) return glassesConfig;
  if (lowerName.includes('đồng hồ')) return watchConfig;

  // Fallback chung theo ngành
  if (
    lowerCat.includes('thời trang') ||
    lowerCat.includes('áo') ||
    lowerCat.includes('quần')
  )
    return tshirtConfig;
  if (lowerCat.includes('đồ da') || lowerCat.includes('giày'))
    return shoesConfig;
  if (lowerCat.includes('hương') || lowerCat.includes('mỹ phẩm'))
    return perfumeConfig;
  if (lowerCat.includes('nội thất') || lowerCat.includes('sống'))
    return ceramicConfig;

  // Mặc định 2 kích cỡ
  return {
    variants: [
      { name: 'Phiên bản', options: ['Tiêu chuẩn', 'Cao cấp (Kèm Hộp Quà)'] },
    ],
    buildSkus: (bp, imgs) => [
      {
        value: 'Tiêu chuẩn',
        priceDelta: 0,
        stock: 30,
        options: [{ variantName: 'Phiên bản', optionValue: 'Tiêu chuẩn' }],
      },
      {
        value: 'Cao cấp (Kèm Hộp Quà)',
        priceDelta: 100000,
        stock: 20,
        options: [
          { variantName: 'Phiên bản', optionValue: 'Cao cấp (Kèm Hộp Quà)' },
        ],
      },
    ],
  };
}

// ── THỰC THI SEED BIẾN THỂ & SKU ─────────────────────────────────────────────

async function seedRichSkus() {
  console.log(
    '🚀 Bắt đầu tạo biến thể (Variants) và SKU chi tiết cho toàn bộ sản phẩm...',
  );

  const products = await prisma.product.findMany({
    include: {
      translations: true,
      skus: { orderBy: { id: 'asc' } },
    },
    orderBy: { id: 'asc' },
  });

  console.log(`Tìm thấy ${products.length} sản phẩm cần cấu hình SKU.`);
  let updatedCount = 0;
  let newSkusCreated = 0;

  for (const p of products) {
    const name = p.translations[0]?.name || 'Sản phẩm';
    const firstCategory = p.categoryIds[0]
      ? await prisma.category.findUnique({
          where: { id: p.categoryIds[0] },
          include: { translations: true },
        })
      : null;
    const cat = firstCategory?.translations[0]?.name || '';
    const existingSku = p.skus[0];
    if (!existingSku) {
      console.log(`Bỏ qua sản phẩm #${p.id} vì không có SKU gốc.`);
      continue;
    }

    // Lấy mảng ảnh từ existingSku
    let rawImages: string[] = [];
    if (Array.isArray(existingSku.images)) {
      rawImages = existingSku.images as string[];
    } else if (typeof existingSku.images === 'string') {
      try {
        const parsed = JSON.parse(existingSku.images);
        if (Array.isArray(parsed)) rawImages = parsed;
        else rawImages = [existingSku.images];
      } catch {
        rawImages = [existingSku.images];
      }
    }

    // Lấy config phù hợp
    let config: ProductVariantConfig;
    if (p.id === 134) config = femaleFashionConfig;
    else if (p.id === 298) config = aodaiConfig;
    else if (p.id === 149) config = tshirtConfig;
    else if (p.id === 151) config = trousersConfig;
    else if (p.id === 137) config = shoesConfig;
    else if (p.id === 138) config = bagConfig;
    else if (p.id === 143) config = perfumeConfig;
    else if (p.id === 144) config = serumConfig;
    else if (p.id === 145) config = candleConfig;
    else if (p.id === 272) config = teaConfig;
    else if (p.id === 147) config = ceramicConfig;
    else if (p.id === 146) config = lampConfig;
    else if (p.id === 142) config = penConfig;
    else if (p.id === 141) config = glassesConfig;
    else if (p.id === 140) config = watchConfig;
    else if (p.id === 318) config = passportConfig;
    else config = getDefaultConfigForProduct(name, cat);

    // 1. Ghi phân loại vào Product.variants
    const { variants, optionId } = buildVariants(config.variants);
    await prisma.product.update({
      where: { id: p.id },
      data: { variants: variants as never },
    });
    const optionIdsOf = (
      opts: Array<{ variantName: string; optionValue: string }>,
    ) =>
      opts.flatMap((o) => {
        const id = optionId(o.variantName, o.optionValue);
        return id === undefined ? [] : [id];
      });

    // 2. Tính toán các tổ hợp SKU
    const combinations = config.buildSkus(p.basePrice, rawImages);

    // Tổ hợp đầu tiên gán cho existingSku (giữ nguyên ID SKU gốc: 354, 357, ...)
    const firstCombo = combinations[0];
    const firstSkuImages = pickImages(
      rawImages,
      firstCombo.imageIndices || [0],
      rawImages,
    );

    await prisma.sKU.update({
      where: { id: existingSku.id },
      data: {
        value: firstCombo.value,
        price: Math.max(1000, p.basePrice + firstCombo.priceDelta),
        stock: firstCombo.stock,
        images: firstSkuImages,
        optionIds: optionIdsOf(firstCombo.options),
      },
    });

    // Các tổ hợp còn lại tạo mới SKU
    for (let i = 1; i < combinations.length; i++) {
      const combo = combinations[i];
      const comboImgs = pickImages(
        rawImages,
        combo.imageIndices || [0],
        rawImages,
      );

      await prisma.sKU.create({
        data: {
          productId: p.id,
          value: combo.value,
          price: Math.max(1000, p.basePrice + combo.priceDelta),
          stock: combo.stock,
          images: comboImgs,
          createdById: p.createdById,
          sellerSku: `SKU-${p.id}-${i + 1}`,
          optionIds: optionIdsOf(combo.options),
        },
      });

      newSkusCreated++;
    }

    updatedCount++;
    if (updatedCount % 25 === 0 || updatedCount <= 15) {
      console.log(
        `  + Đã cấu hình SKU cho #${p.id} [${name}]: ${config.variants.length} biến thể, ${combinations.length} SKUs.`,
      );
    }
  }

  console.log(`\n🎉 HOÀN THÀNH TẤT CẢ!`);
  console.log(`- Đã cập nhật biến thể cho ${updatedCount} sản phẩm.`);
  console.log(`- Đã tạo mới thêm ${newSkusCreated} SKUs.`);

  await prisma.$disconnect();
}

seedRichSkus().catch((err) => {
  console.error('Lỗi khi seed biến thể & SKU:', err);
  process.exit(1);
});
