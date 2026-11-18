import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

async function applyAssets() {
  console.log(
    '🚀 Bắt đầu cập nhật toàn bộ ảnh & video Pinterest cục bộ vào Database...',
  );

  // 1. Cập nhật User & Shop Settings
  console.log(
    '  → Cập nhật logo, avatar, banner cho các shop và người dùng...',
  );
  await prisma.user.updateMany({
    where: { email: 'minhnt2510@gmail.com' },
    data: { avatar: '/uploads/feed/koc_reviews/rev_img_01.jpg' },
  });

  const shopConfigs = [
    {
      email: 'maison@atelier.com',
      avatar: '/uploads/feed/artisan_stories/artisan_01.jpg',
      banner: '/uploads/products/fashion_silk/silk_11.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_01.jpg',
    },
    {
      email: 'heritage@oxford.com',
      avatar: '/uploads/feed/artisan_stories/artisan_02.jpg',
      banner: '/uploads/products/leather_bespoke/leather_15.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_02.jpg',
    },
    {
      email: 'chrono@heritage.com',
      avatar: '/uploads/products/jewelry_watches/jewel_01.jpg',
      banner: '/uploads/products/jewelry_watches/jewel_16.jpg',
      logo: '/uploads/products/jewelry_watches/jewel_02.jpg',
    },
    {
      email: 'larome@perfume.com',
      avatar: '/uploads/feed/artisan_stories/artisan_03.jpg',
      banner: '/uploads/products/scent_tea/scent_17.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_03.jpg',
    },
    {
      email: 'nordic@living.com',
      avatar: '/uploads/feed/artisan_stories/artisan_04.jpg',
      banner: '/uploads/products/decor_ceramics/decor_17.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_04.jpg',
    },
  ];

  for (const shop of shopConfigs) {
    const user = await prisma.user.findFirst({ where: { email: shop.email } });
    if (user) {
      await prisma.user.update({
        where: { id: user.id },
        data: { avatar: shop.avatar },
      });
      await prisma.shop.updateMany({
        where: { sellerId: user.id },
        data: {
          banner: shop.banner,
          logo: shop.logo,
        },
      });
    }
  }

  // Cập nhật Brand Logo
  await prisma.brand.updateMany({
    data: { logo: '/uploads/products/jewelry_watches/jewel_01.jpg' },
  });

  // 2. Cập nhật hình ảnh SKU của 15 sản phẩm
  console.log('  → Cập nhật danh sách ảnh cho 15 sản phẩm...');
  const productImagesMap: Record<number, string[]> = {
    // Thời Trang Thiết Kế
    134: [
      '/uploads/products/fashion_silk/silk_01.jpg',
      '/uploads/products/fashion_silk/silk_02.jpg',
      '/uploads/products/fashion_silk/silk_03.jpg',
      '/uploads/products/fashion_silk/silk_04.jpg',
    ],
    135: [
      '/uploads/products/fashion_silk/silk_12.jpg',
      '/uploads/products/fashion_silk/silk_13.jpg',
      '/uploads/products/fashion_silk/silk_14.jpg',
    ],
    136: [
      '/uploads/products/fashion_silk/silk_08.jpg',
      '/uploads/products/fashion_silk/silk_09.jpg',
      '/uploads/products/fashion_silk/silk_10.jpg',
    ],

    // Đồ Da Thủ Công
    137: [
      '/uploads/products/leather_bespoke/leather_01.jpg',
      '/uploads/products/leather_bespoke/leather_02.jpg',
      '/uploads/products/leather_bespoke/leather_03.jpg',
      '/uploads/products/leather_bespoke/leather_04.jpg',
    ],
    138: [
      '/uploads/products/leather_bespoke/leather_05.jpg',
      '/uploads/products/leather_bespoke/leather_06.jpg',
      '/uploads/products/leather_bespoke/leather_07.jpg',
      '/uploads/products/leather_bespoke/leather_08.jpg',
    ],
    139: [
      '/uploads/products/leather_bespoke/leather_09.jpg',
      '/uploads/products/leather_bespoke/leather_10.jpg',
      '/uploads/products/leather_bespoke/leather_11.jpg',
    ],

    // Đồng Hồ & Trang Sức
    140: [
      '/uploads/products/jewelry_watches/jewel_01.jpg',
      '/uploads/products/jewelry_watches/jewel_02.jpg',
      '/uploads/products/jewelry_watches/jewel_03.jpg',
    ],
    141: [
      '/uploads/products/jewelry_watches/jewel_04.jpg',
      '/uploads/products/jewelry_watches/jewel_05.jpg',
      '/uploads/products/jewelry_watches/jewel_06.jpg',
    ],
    142: [
      '/uploads/products/jewelry_watches/jewel_07.jpg',
      '/uploads/products/jewelry_watches/jewel_08.jpg',
      '/uploads/products/jewelry_watches/jewel_09.jpg',
    ],

    // Hương Thơm & Trà Niche
    143: [
      '/uploads/products/scent_tea/scent_01.jpg',
      '/uploads/products/scent_tea/scent_02.jpg',
      '/uploads/products/scent_tea/scent_03.jpg',
    ],
    144: [
      '/uploads/products/scent_tea/scent_07.jpg',
      '/uploads/products/scent_tea/scent_08.jpg',
      '/uploads/products/scent_tea/scent_09.jpg',
    ],
    145: [
      '/uploads/products/scent_tea/scent_04.jpg',
      '/uploads/products/scent_tea/scent_05.jpg',
      '/uploads/products/scent_tea/scent_06.jpg',
    ],

    // Nội Thất & Gốm Mộc
    146: [
      '/uploads/products/decor_ceramics/decor_01.jpg',
      '/uploads/products/decor_ceramics/decor_02.jpg',
      '/uploads/products/decor_ceramics/decor_03.jpg',
    ],
    147: [
      '/uploads/products/decor_ceramics/decor_04.jpg',
      '/uploads/products/decor_ceramics/decor_05.jpg',
      '/uploads/products/decor_ceramics/decor_06.jpg',
    ],
    148: [
      '/uploads/products/decor_ceramics/decor_07.jpg',
      '/uploads/products/decor_ceramics/decor_08.jpg',
      '/uploads/products/decor_ceramics/decor_09.jpg',
    ],
  };

  for (const [prodId, images] of Object.entries(productImagesMap)) {
    const id = Number(prodId);
    await prisma.sKU.updateMany({
      where: { productId: id },
      data: { image: images[0] ?? null },
    });
  }

  // 3. Cập nhật bài đăng SellerPosts
  console.log('  → Cập nhật hình ảnh bài đăng cộng đồng / nhật ký xưởng...');
  const postImagesMap: Record<number, string[]> = {
    96: [
      '/uploads/products/fashion_silk/silk_05.jpg',
      '/uploads/products/fashion_silk/silk_01.jpg',
    ],
    97: [
      '/uploads/feed/artisan_stories/artisan_05.jpg',
      '/uploads/products/fashion_silk/silk_06.jpg',
    ],
    98: ['/uploads/products/fashion_silk/silk_07.jpg'],
    99: [
      '/uploads/products/leather_bespoke/leather_05.jpg',
      '/uploads/products/leather_bespoke/leather_06.jpg',
    ],
    100: ['/uploads/feed/artisan_stories/artisan_07.jpg'],
    101: ['/uploads/products/leather_bespoke/leather_09.jpg'],
    102: [
      '/uploads/products/jewelry_watches/jewel_03.jpg',
      '/uploads/products/jewelry_watches/jewel_04.jpg',
    ],
    103: ['/uploads/products/jewelry_watches/jewel_05.jpg'],
    104: [
      '/uploads/products/scent_tea/scent_07.jpg',
      '/uploads/products/scent_tea/scent_08.jpg',
    ],
    105: ['/uploads/feed/artisan_stories/artisan_08.jpg'],
    106: [
      '/uploads/products/decor_ceramics/decor_04.jpg',
      '/uploads/products/decor_ceramics/decor_05.jpg',
    ],
    107: ['/uploads/feed/artisan_stories/artisan_09.jpg'],
  };

  for (const [postId, images] of Object.entries(postImagesMap)) {
    const id = Number(postId);
    await prisma.sellerPost.updateMany({
      where: { id },
      data: { images },
    });
  }

  console.log(
    '✅ Đã cập nhật thành công 100% tài nguyên ảnh thực tế vào Database!',
  );
  await prisma.$disconnect();
}

applyAssets().catch((e) => {
  console.error('Lỗi khi cập nhật:', e);
  process.exit(1);
});
