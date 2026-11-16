import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function expand() {
  console.log(
    '🚀 Bắt đầu sửa ảnh sản phẩm bị sai và mở rộng danh mục / sản phẩm mới...',
  );

  // 1. Sửa ảnh các sản phẩm bị sai ảnh (bút ký, kính mát, serum, đồng hồ)
  console.log('  → Sửa ảnh chính xác cho Bút ký, Kính mát, Serum, Đồng hồ...');

  // 140: Đồng hồ
  await prisma.sKU.updateMany({
    where: { productId: 140 },
    data: {
      images: [
        '/uploads/products/watches/watch_01.jpg',
        '/uploads/products/watches/watch_02.jpg',
        '/uploads/products/watches/watch_03.jpg',
        '/uploads/products/watches/watch_04.jpg',
      ],
    },
  });

  // 141: Kính Mát Aviator (trước bị nhầm sang đồng hồ)
  await prisma.sKU.updateMany({
    where: { productId: 141 },
    data: {
      images: [
        '/uploads/products/sunglasses/glass_01.jpg',
        '/uploads/products/sunglasses/glass_02.jpg',
        '/uploads/products/sunglasses/glass_03.jpg',
        '/uploads/products/sunglasses/glass_04.jpg',
      ],
    },
  });

  // 142: Bút Ký Kim Loại (trước bị nhầm sang đồng hồ)
  await prisma.sKU.updateMany({
    where: { productId: 142 },
    data: {
      images: [
        '/uploads/products/metal_pens/pen_01.jpg',
        '/uploads/products/metal_pens/pen_02.jpg',
        '/uploads/products/metal_pens/pen_04.jpg',
        '/uploads/products/metal_pens/pen_05.jpg',
      ],
    },
  });

  // 144: Serum Tinh Chất Vàng 24K (trước bị nhầm sang đá)
  await prisma.sKU.updateMany({
    where: { productId: 144 },
    data: {
      images: [
        '/uploads/products/skincare_serum/serum_01.jpg',
        '/uploads/products/skincare_serum/serum_02.jpg',
        '/uploads/products/skincare_serum/serum_03.jpg',
        '/uploads/products/skincare_serum/serum_04.jpg',
      ],
    },
  });

  console.log(
    '  ✓ Đã sửa chuẩn xác 100% ảnh cho các sản phẩm 140, 141, 142, 144!',
  );

  // 2. Tạo thêm các danh mục mới: Áo Thun, Quần Tây, Áo Sơ Mi, Bút Ký
  console.log('  → Bổ sung danh mục sản phẩm mới...');
  const lang = await prisma.language.findFirst({ where: { code: 'vi' } });
  if (!lang) throw new Error('Không tìm thấy ngôn ngữ vi');

  const newCategoriesDef = [
    'Áo Thun & Polo Thiết Kế',
    'Quần Tây & Denim Sartorial',
    'Áo Sơ Mi May Đo Cao Cấp',
    'Bút Ký & Phụ Kiện Doanh Nhân',
  ];

  const categoryMap = new Map<string, any>();
  for (const name of newCategoriesDef) {
    let cat = await prisma.category.findFirst({
      where: { translations: { some: { name } } },
    });
    if (!cat) {
      cat = await prisma.category.create({
        data: {
          translations: {
            create: {
              languageId: lang.id,
              name,
              description: `Bộ sưu tập ${name}`,
            },
          },
        },
      });
    }
    categoryMap.set(name, cat);
  }

  // Lấy các shop để gán sản phẩm
  const sellers = await prisma.user.findMany({
    where: { role: { name: 'SELLER' } },
    orderBy: { id: 'asc' },
  });
  const brand = await prisma.brand.findFirst();
  if (!brand || sellers.length < 5) {
    console.error('Thiếu brand hoặc sellers!');
    return;
  }

  // 3. Thêm danh sách sản phẩm mới phong phú (Áo thun, Quần tây, Sơ mi, Bút ký, v.v.)
  console.log('  → Thêm các sản phẩm Áo thun, Quần tây, Sơ mi, Bút ký mới...');
  const newProducts = [
    {
      name: 'Áo Thun Nam Cotton Compact 100% Chống Nhăn Cao Cấp',
      desc: 'Chất liệu sợi bông Cotton Compact 260gsm dệt mật độ cao, co giãn tự nhiên, bề mặt mịn mát, không xù lông sau nhiều lần giặt.',
      price: 450000,
      sellerId: sellers[0].id, // Tiệm May Lụa An Nhiên
      categoryName: 'Áo Thun & Polo Thiết Kế',
      images: [
        '/uploads/products/tshirts/tshirt_01.jpg',
        '/uploads/products/tshirts/tshirt_02.jpg',
        '/uploads/products/tshirts/tshirt_03.jpg',
        '/uploads/products/tshirts/tshirt_04.jpg',
      ],
    },
    {
      name: 'Áo Polo Dệt Kim Silk-Cotton Phom Dáng Thanh Lịch',
      desc: 'Sự kết hợp tinh tế giữa lụa tơ tằm và sợi bông Ai Cập. Cổ áo bo dệt tinh xảo, cúc khảm xà cừ tự nhiên đẳng cấp quý ông.',
      price: 850000,
      sellerId: sellers[0].id,
      categoryName: 'Áo Thun & Polo Thiết Kế',
      images: [
        '/uploads/products/tshirts/tshirt_05.jpg',
        '/uploads/products/tshirts/tshirt_06.jpg',
        '/uploads/products/tshirts/tshirt_07.jpg',
      ],
    },
    {
      name: 'Quần Tây Nam Xếp Ly Phong Cách Sartorial Cổ Điển',
      desc: 'Dáng quần xếp ly đôi tăng độ thoải mái, cạp quần bản cao Gurkha đai liền sang trọng, chất vải wool pha lụa đứng phom tuyệt đối.',
      price: 1350000,
      sellerId: sellers[0].id,
      categoryName: 'Quần Tây & Denim Sartorial',
      images: [
        '/uploads/products/trousers/trouser_01.jpg',
        '/uploads/products/trousers/trouser_02.jpg',
        '/uploads/products/trousers/trouser_03.jpg',
        '/uploads/products/trousers/trouser_04.jpg',
      ],
    },
    {
      name: 'Quần Âu Nam Phom Slim-Fit Co Giãn Đi Làm & Công Tác',
      desc: 'Vải tuýt-xi cao cấp chống nhăn, chống bám bụi, đường ly là vĩnh viễn, thiết kế túi ẩn tiện lợi cho quý ông văn phòng hiện đại.',
      price: 980000,
      sellerId: sellers[0].id,
      categoryName: 'Quần Tây & Denim Sartorial',
      images: [
        '/uploads/products/trousers/trouser_05.jpg',
        '/uploads/products/trousers/trouser_06.jpg',
        '/uploads/products/trousers/trouser_07.jpg',
      ],
    },
    {
      name: 'Áo Sơ Mi Nam Oxford Trắng Dệt Nổi Khâu Tay Tinh Mỹ',
      desc: 'Chất vải Oxford dệt thoi thoáng khí, cổ áo Button-Down giữ phom chuẩn mực, đường may cuốn mép giấu chỉ thủ công cao cấp.',
      price: 890000,
      sellerId: sellers[0].id,
      categoryName: 'Áo Sơ Mi May Đo Cao Cấp',
      images: [
        '/uploads/products/shirts/shirt_01.jpg',
        '/uploads/products/shirts/shirt_02.jpg',
        '/uploads/products/shirts/shirt_03.jpg',
        '/uploads/products/shirts/shirt_04.jpg',
      ],
    },
    {
      name: 'Áo Sơ Mi Lụa Dáng Rộng Thanh Lịch Phong Cách Quiet Luxury',
      desc: 'Lụa Habutai mềm nhẹ như làn mây, gam màu be sữa trang nhã, ve áo mềm phóng khoáng cho những buổi dạo phố và dạ tiệc hoàng hôn.',
      price: 1650000,
      sellerId: sellers[0].id,
      categoryName: 'Áo Sơ Mi May Đo Cao Cấp',
      images: [
        '/uploads/products/shirts/shirt_05.jpg',
        '/uploads/products/shirts/shirt_06.jpg',
        '/uploads/products/shirts/shirt_07.jpg',
      ],
    },
    {
      name: 'Bút Máy Kim Loại Mạ Vàng 24K Ngòi Khắc Hoa Văn Cổ Điển',
      desc: 'Thân bút chế tác từ hợp kim đồng thau mạ vàng 24K, ngòi bút thép không gỉ hai tông màu viết nét chữ thanh đậm êm ái, kèm hộp quà nhung.',
      price: 1850000,
      sellerId: sellers[2].id, // Trang Sức Bạc Tinh Khôi
      categoryName: 'Bút Ký & Phụ Kiện Doanh Nhân',
      images: [
        '/uploads/products/metal_pens/pen_06.jpg',
        '/uploads/products/metal_pens/pen_08.jpg',
        '/uploads/products/metal_pens/pen_09.jpg',
        '/uploads/products/metal_pens/pen_10.jpg',
      ],
    },
    {
      name: 'Bút Dạ Bi Doanh Nhân Thân Đen Nhám Viền Vàng Kim',
      desc: 'Mực gel lăn bi cao cấp nhập khẩu từ Đức, cầm đầm tay, nắp cài khắc họa tiết guilloche tinh mỹ, thích hợp cho lễ ký kết hợp đồng.',
      price: 1250000,
      sellerId: sellers[2].id,
      categoryName: 'Bút Ký & Phụ Kiện Doanh Nhân',
      images: [
        '/uploads/products/metal_pens/pen_11.jpg',
        '/uploads/products/metal_pens/pen_12.jpg',
        '/uploads/products/metal_pens/pen_13.jpg',
        '/uploads/products/metal_pens/pen_14.jpg',
      ],
    },
    {
      name: 'Kính Mát Phi Công Polarized Gọng Titanium Siêu Nhẹ',
      desc: 'Tròng kính phân cực chống lóa và chống tia cực tím 100%, gọng hợp kim titanium chỉ nặng 18 gram, đêm lại cảm giác đeo êm ái cả ngày.',
      price: 2450000,
      sellerId: sellers[2].id,
      categoryName: 'Bút Ký & Phụ Kiện Doanh Nhân',
      images: [
        '/uploads/products/sunglasses/glass_06.jpg',
        '/uploads/products/sunglasses/glass_08.jpg',
        '/uploads/products/sunglasses/glass_09.jpg',
      ],
    },
  ];

  for (const [idx, np] of newProducts.entries()) {
    const cat = categoryMap.get(np.categoryName);
    const prod = await prisma.product.create({
      data: {
        basePrice: np.price,
        virtualPrice: Math.round(np.price * 1.2),
        sku: `ITEM-${Date.now()}-${idx + 1}`,
        isPublic: true,
        moderationStatus: 'APPROVED',
        brandId: brand.id,
        createdById: np.sellerId,
        translations: {
          create: { languageId: lang.id, name: np.name, description: np.desc },
        },
        categoryIds: [cat.id],
        skus: {
          create: {
            value: 'Tiêu chuẩn',
            price: np.price,
            stock: 35,
            images: np.images,
            createdById: np.sellerId,
          },
        },
      },
    });
    console.log(`  + Đã tạo sản phẩm mới #${prod.id}: ${np.name}`);
  }

  // 4. Sửa các Seller Posts để trỏ đúng ảnh sản phẩm
  console.log(
    '  → Cập nhật Seller Posts sang ảnh bút ký và kính mát thực tế...',
  );
  // Post 102: Trang Sức Bạc -> Nhẫn / Kính
  await prisma.sellerPost.updateMany({
    where: { id: 102 },
    data: {
      images: [
        '/uploads/products/sunglasses/glass_01.jpg',
        '/uploads/products/sunglasses/glass_02.jpg',
      ],
    },
  });

  // Post 103: Trang Sức Bạc -> Bút ký kim loại
  await prisma.sellerPost.updateMany({
    where: { id: 103 },
    data: {
      images: ['/uploads/products/metal_pens/pen_01.jpg'],
    },
  });

  console.log('✅ Hoàn tất mở rộng danh mục và cập nhật cơ sở dữ liệu!');
  await prisma.$disconnect();
}

expand().catch((e) => {
  console.error('Lỗi khi mở rộng catalog:', e);
  process.exit(1);
});
