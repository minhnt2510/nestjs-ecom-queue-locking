/**
 * Seed script — Luxury Curated Multi-Vendor Marketplace
 * Chạy: npx tsx prisma/seed.ts
 *
 * Tài khoản:
 *   Admin  : admin@gmail.com        / Admin123!
 *   Bạn    : minhnt2510@gmail.com   / Minh123!
 *   Seller1: maison@atelier.com     / Seller123! (Atelier Maison de Soie)
 *   Seller2: heritage@oxford.com    / Seller123! (Oxford & Heritage Craft)
 *   Seller3: chrono@heritage.com    / Seller123! (Chrono & Co. Horlogerie)
 *   Seller4: larome@perfume.com     / Seller123! (Maison de L'Arôme)
 *   Seller5: nordic@living.com      / Seller123! (Nordic Art & Living)
 */

import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

const hash = (pwd: string) => bcrypt.hash(pwd, 10);

async function main() {
  console.log('🏛️ Bắt đầu khởi tạo dữ liệu Luxury Marketplace...');

  // Xóa sạch dữ liệu cũ theo đúng thứ tự ràng buộc
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE 
      "User", "Product", "Category", "Brand",
      "Order", "Promotion", "Wallet", "PaymentIntent" 
    CASCADE;
  `);

  // ── Admin & User của bạn ────────────────────────────────────────────────
  console.log('  → Tạo tài khoản Admin và tài khoản thành viên của bạn...');
  await prisma.user.create({
    data: {
      email: 'admin@gmail.com',
      name: 'Curator Admin',
      password: await hash('Admin123!'),
      phone: '0900000000',
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });

  const mainUser = await prisma.user.create({
    data: {
      email: 'minhnt2510@gmail.com',
      name: 'Nguyễn Tấn Minh',
      password: await hash('Minh123!'),
      phone: '0901234567',
      role: 'BUYER',
      status: 'ACTIVE',
      avatar: '/uploads/feed/koc_reviews/rev_img_01.jpg',
    },
  });

  // ── 5 Luxury Sellers ─────────────────────────────────────────────────────
  console.log('  → Khởi tạo 5 thương hiệu cao cấp...');
  const luxurySellers = [
    {
      email: 'maison@atelier.com',
      name: 'Tiệm May Lụa An Nhiên',
      shopName: 'Tiệm May Lụa An Nhiên',
      phoneNumber: '0911001122',
      avatar: '/uploads/feed/artisan_stories/artisan_01.jpg',
      banner: '/uploads/products/fashion_silk/silk_11.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_01.jpg',
      description:
        'Xưởng may đo lụa tơ tằm thủ công, áo dài cách tân và váy đầm thiết kế thanh lịch, gìn giữ nét duyên dáng Việt Nam.',
      pickupProvinceCode: 'HA_NOI',
      pickupAddress: 'Số 12 Phố Tràng Tiền, Quận Hoàn Kiếm, Hà Nội',
    },
    {
      email: 'heritage@oxford.com',
      name: 'Đồ Da Thủ Công Hồn Xưa',
      shopName: 'Đồ Da Thủ Công Hồn Xưa',
      phoneNumber: '0922002233',
      avatar: '/uploads/feed/artisan_stories/artisan_02.jpg',
      banner: '/uploads/products/leather_bespoke/leather_15.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_02.jpg',
      description:
        'Chế tác đồ da mộc thủ công từ da thảo mộc cao cấp. Từng đường kim mũi chỉ khâu tay tinh tế, bền bỉ theo năm tháng.',
      pickupProvinceCode: 'HA_NOI',
      pickupAddress: 'Số 88 Hàng Gai, Quận Hoàn Kiếm, Hà Nội',
    },
    {
      email: 'chrono@heritage.com',
      name: 'Trang Sức Bạc Tinh Khôi',
      shopName: 'Trang Sức Bạc Tinh Khôi',
      phoneNumber: '0933003344',
      avatar: '/uploads/products/jewelry_watches/jewel_01.jpg',
      banner: '/uploads/products/jewelry_watches/jewel_16.jpg',
      logo: '/uploads/products/jewelry_watches/jewel_02.jpg',
      description:
        'Trang sức bạc 925 thủ công và đá ngọc tự nhiên, thiết kế tối giản, tinh tế cho người yêu phong cách thanh lịch.',
      pickupProvinceCode: 'DA_NANG',
      pickupAddress: 'Số 15 Lê Duẩn, Quận Hải Châu, Đà Nẵng',
    },
    {
      email: 'larome@perfume.com',
      name: 'Trà Hương Việt Cổ Truyền',
      shopName: 'Trà Hương Việt Cổ Truyền',
      phoneNumber: '0944004455',
      avatar: '/uploads/feed/artisan_stories/artisan_03.jpg',
      banner: '/uploads/products/scent_tea/scent_17.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_03.jpg',
      description:
        'Tuyển chọn các dòng trà sen Tây Hồ ướp bông gạo, Shan Tuyết cổ thụ Hà Giang và trà thảo mộc tự nhiên thơm ngọt thanh tao.',
      pickupProvinceCode: 'LAM_DONG',
      pickupAddress: 'Đồi Chè Cầu Đất, TP. Đà Lạt, Lâm Đồng',
    },
    {
      email: 'nordic@living.com',
      name: 'Gốm Mộc Sài Gòn',
      shopName: 'Gốm Mộc Sài Gòn',
      phoneNumber: '0955005566',
      avatar: '/uploads/feed/artisan_stories/artisan_04.jpg',
      banner: '/uploads/products/decor_ceramics/decor_17.jpg',
      logo: '/uploads/feed/artisan_stories/artisan_04.jpg',
      description:
        'Sản phẩm gốm mộc vuốt tay thủ công men hỏa biến, mang vẻ đẹp tự nhiên, mộc mạc và ấm áp cho không gian sống.',
      pickupProvinceCode: 'HO_CHI_MINH',
      pickupAddress:
        'Số 42 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh',
    },
  ];

  const createdSellers: any[] = [];
  for (const s of luxurySellers) {
    const {
      banner,
      description,
      logo,
      pickupProvinceCode,
      pickupAddress,
      shopName,
      phoneNumber,
      ...userData
    } = s;
    const seller = await prisma.user.create({
      data: {
        ...userData,
        phone: phoneNumber,
        password: await hash('Seller123!'),
        role: 'SELLER',
        status: 'ACTIVE',
        shop: {
          create: {
            name: shopName,
            banner,
            description,
            logo,
            pickupProvinceCode,
            pickupAddress,
            applicationStatus: 'APPROVED',
          },
        },
      },
    });
    createdSellers.push(seller);
  }

  // ── Categories & Brands ──────────────────────────────────────────────────
  console.log('  → Tạo danh mục thương mại điện tử cao cấp...');
  const brand = await prisma.brand.create({
    data: {
      name: 'Vendaria Atelier',
      logo: '/uploads/products/jewelry_watches/jewel_01.jpg',
    },
  });

  const luxuryCategories = [
    'Thời Trang Thiết Kế',
    'Đồ Da & Giày Thủ Công',
    'Đồng Hồ & Trang Sức',
    'Nước Hoa & Mỹ Phẩm Niche',
    'Nội Thất & Không Gian Sống',
  ];

  const createdCategories: any[] = [];
  for (const name of luxuryCategories) {
    const cat = await prisma.category.create({ data: { name } });
    createdCategories.push(cat);
  }

  // ── Products (Luxury E-commerce) ─────────────────────────────────────────
  console.log(
    '  → Tạo danh mục sản phẩm thời trang, công nghệ, đồng hồ, nội thất cao cấp...',
  );
  const luxuryProducts = [
    // Shop 1: Thời trang cao cấp
    {
      name: 'Đầm Lụa Dạ Hội Satin Silk Sang Trọng',
      desc: 'Được dệt từ 100% tơ tằm Mulberry thượng hạng, đường may ẩn giấu thủ công, tôn vinh nét đẹp thanh tao quý phái.',
      price: 4850000,
      sellerIdx: 0,
      catIdx: 0,
      images: [
        '/uploads/products/fashion_silk/silk_01.jpg',
        '/uploads/products/fashion_silk/silk_02.jpg',
      ],
    },
    {
      name: 'Áo Măng Tô Cashmere Dáng Dài Thu Đông',
      desc: 'Chất liệu len Cashmere nhập khẩu mềm mịn tuyệt đối, ve áo cổ điển thanh lịch, khả năng giữ ấm hoàn hảo.',
      price: 8900000,
      sellerIdx: 0,
      catIdx: 0,
      images: [
        '/uploads/products/fashion_silk/silk_12.jpg',
        '/uploads/products/fashion_silk/silk_13.jpg',
      ],
    },
    {
      name: 'Bộ Blazer Tweed Dệt Thủ Công Haute Couture',
      desc: 'Dệt sợi tweed kim tuyến tinh xảo, cúc mạ vàng chạm khắc thủ công, tạo nên phom dáng chuẩn mực sang trọng.',
      price: 6200000,
      sellerIdx: 0,
      catIdx: 0,
      images: ['/uploads/products/fashion_silk/silk_08.jpg'],
    },

    // Shop 2: Đồ da thủ công
    {
      name: 'Giày Da Oxford Bespoke Da Bò Pháp Khâu Tay',
      desc: 'Chế tác thủ công hơn 40 giờ từ da bê Box Calf tuyển chọn, cấu trúc Goodyear Welted bền bỉ trường tồn cùng thời gian.',
      price: 5600000,
      sellerIdx: 1,
      catIdx: 1,
      images: [
        '/uploads/products/leather_bespoke/leather_01.jpg',
        '/uploads/products/leather_bespoke/leather_02.jpg',
      ],
    },
    {
      name: 'Túi Xách Duffle Da Bò Pull-up Cao Cấp',
      desc: 'Da bò thuộc sáp nguyên tấm dày dặn, khóa đồng nguyên khối phủ patina cổ điển, lý tưởng cho những chuyến công tác.',
      price: 7200000,
      sellerIdx: 1,
      catIdx: 1,
      images: ['/uploads/products/leather_bespoke/leather_05.jpg'],
    },
    {
      name: 'Ví Dài Cầm Tay Da Epsom Khâu Tay Tinh Tế',
      desc: 'Bề mặt dập vân Epsom chống trầy xước, lót da dê Chèvre mềm mại, đựng vừa vặn điện thoại và thẻ ngân hàng.',
      price: 2400000,
      sellerIdx: 1,
      catIdx: 1,
      images: ['/uploads/products/leather_bespoke/leather_09.jpg'],
    },

    // Shop 3: Đồng hồ & Trang sức
    {
      name: 'Đồng Hồ Cơ Automatic Heritage Sapphire 41mm',
      desc: 'Mặt kính Sapphire nguyên khối chống trầy, bộ máy Automatic 28.800 vph dự trữ cót 48h, vỏ thép 316L đánh bóng satin.',
      price: 18500000,
      sellerIdx: 2,
      catIdx: 2,
      images: [
        '/uploads/products/jewelry_watches/jewel_01.jpg',
        '/uploads/products/jewelry_watches/jewel_02.jpg',
      ],
    },
    {
      name: 'Kính Mát Aviator Gọng Titanium Mạ Vàng 18K',
      desc: 'Gọng titanium siêu nhẹ mạ vàng 18K bền màu, tròng kính phân cực chống tia UV400 bảo vệ mắt tuyệt đối.',
      price: 4200000,
      sellerIdx: 2,
      catIdx: 2,
      images: ['/uploads/products/jewelry_watches/jewel_04.jpg'],
    },
    {
      name: 'Bút Ký Kim Loại Mạ Vàng Chạm Khắc Guilloché',
      desc: 'Thân bút chế tác bằng kim loại quý mạ vàng, ngòi bút êm ái thích hợp cho ký kết hợp đồng và quà tặng doanh nhân.',
      price: 3100000,
      sellerIdx: 2,
      catIdx: 2,
      images: ['/uploads/products/jewelry_watches/jewel_07.jpg'],
    },

    // Shop 4: Nước hoa & Mỹ phẩm Niche
    {
      name: 'Nước Hoa Niche Santal & Amberwood Extrait 100ml',
      desc: 'Tầng hương trầm ấm từ gỗ tuyết tùng Virginia, hổ phách phương Đông và hoa nhài Sambac. Độ lưu hương trên 12 giờ.',
      price: 3800000,
      sellerIdx: 3,
      catIdx: 3,
      images: [
        '/uploads/products/scent_tea/scent_01.jpg',
        '/uploads/products/scent_tea/scent_02.jpg',
      ],
    },
    {
      name: 'Serum Tinh Chất Vàng 24K Pure Gold Cell Rebirth',
      desc: 'Vụn vàng 24K nguyên chất kết hợp Hyaluronic Acid đa phân tử giúp phục hồi làn da căng bóng và làm chậm lão hóa.',
      price: 2650000,
      sellerIdx: 3,
      catIdx: 3,
      images: ['/uploads/products/scent_tea/scent_07.jpg'],
    },
    {
      name: 'Nến Thơm Cao Cấp Tinh Dầu Oải Hương & Vanilla Grasse',
      desc: 'Sáp đậu nành tự nhiên 100%, bấc gỗ không khói tạo tiếng nổ êm dịu, mang lại không gian thư giãn như spa 5 sao.',
      price: 1200000,
      sellerIdx: 3,
      catIdx: 3,
      images: ['/uploads/products/scent_tea/scent_04.jpg'],
    },

    // Shop 5: Nội thất & Decor
    {
      name: 'Đèn Sàn Điêu Khắc Đá Travertine Nguyên Khối',
      desc: 'Chân đế đá vôi Travertine tự nhiên cắt gọt thủ công, chao đèn vải lanh dệt mộc phát ra ánh sáng vàng ấm cúng.',
      price: 6800000,
      sellerIdx: 4,
      catIdx: 4,
      images: ['/uploads/products/decor_ceramics/decor_01.jpg'],
    },
    {
      name: 'Bình Gốm Nghệ Thuật Wabi-Sabi Men Hỏa Biến',
      desc: 'Nung củi nhiệt độ cao tạo nên bề mặt thô mộc độc bản, nét đẹp tôn vinh sự bất toàn đầy chất thơ phương Đông.',
      price: 1850000,
      sellerIdx: 4,
      catIdx: 4,
      images: ['/uploads/products/decor_ceramics/decor_04.jpg'],
    },
    {
      name: 'Thảm Dệt Tay Sợi Len Cừu Tự Nhiên Scandinavia',
      desc: 'Dệt tay từ sợi len cừu không nhuộm hóa chất, độ đàn hồi êm ái, nâng tầm không gian phòng khách hiện đại.',
      price: 5400000,
      sellerIdx: 4,
      catIdx: 4,
      images: ['/uploads/products/decor_ceramics/decor_07.jpg'],
    },
  ];

  const createdProducts: any[] = [];
  for (const p of luxuryProducts) {
    const seller = createdSellers[p.sellerIdx];
    const cat = createdCategories[p.catIdx];
    const prod = await prisma.product.create({
      data: {
        name: p.name,
        description: p.desc,
        isPublic: true,
        moderationStatus: 'APPROVED',
        brandId: brand.id,
        sellerId: seller.id,
        categoryIds: [cat.id],
        skus: {
          create: {
            value: 'Phiên bản tiêu chuẩn',
            price: p.price,
            stock: 25,
            image: p.images[0] ?? null,
          },
        },
      },
    });
    createdProducts.push(prod);
  }

  // ── Seller Posts (Luxury Editorial Style) ─────────────────────────────────
  console.log(
    '  → Tạo bài đăng nhật ký thương hiệu phong cách Editorial cao cấp...',
  );
  const luxuryPosts = [
    // Atelier Maison de Soie
    {
      sellerIdx: 0,
      content:
        '✨ Kiệt tác mới nhất từ xưởng may: Đầm lụa dạ hội Satin Silk màu Champagne quý phái.\n\nTừng mét vải tơ tằm Mulberry được tuyển chọn kỹ lưỡng, đường may giấu chỉ tinh xảo giúp ôm trọn vóc dáng kiêu kỳ của quý cô. Số lượng giới hạn 15 thiết kế trong mùa lễ hội năm nay.',
      images: [
        '/uploads/products/fashion_silk/silk_01.jpg',
        '/uploads/products/fashion_silk/silk_02.jpg',
      ],
      productIdx: 0,
    },
    {
      sellerIdx: 0,
      content:
        '🧵 Hậu trường xưởng may: Hơn 50 giờ làm việc tỉ mỉ của các nghệ nhân đính kết.\n\nĐối với Atelier Maison de Soie, mỗi chiếc đầm không đơn thuần là trang phục, mà là tác phẩm nghệ thuật tôn vinh tay nghề thủ công Việt Nam đương đại.',
      images: [
        '/uploads/feed/artisan_stories/artisan_05.jpg',
        '/uploads/feed/artisan_stories/artisan_06.jpg',
      ],
      productIdx: null,
    },

    // Oxford & Heritage Craft
    {
      sellerIdx: 1,
      content:
        '👞 Đẳng cấp quý ông cổ điển: Dòng giày Oxford Bespoke da bê Box Calf Pháp vừa hoàn thiện.\n\nCấu trúc Goodyear Welted trứ danh cho phép thay đế linh hoạt, cùng công nghệ thuộc da thảo mộc tạo nên ánh màu Patina biến chuyển độc nhất theo từng bước chân của chủ nhân.',
      images: [
        '/uploads/products/leather_bespoke/leather_01.jpg',
        '/uploads/products/leather_bespoke/leather_02.jpg',
      ],
      productIdx: 3,
    },
    {
      sellerIdx: 1,
      content:
        '🪵 Nghệ thuật thuộc da tự nhiên: Chúng tôi chỉ chọn những tấm da bò đực tốt nhất từ các xưởng thuộc da gia đình lâu đời ở Florence, Ý.\n\nChính hương thơm tự nhiên và độ dẻo dai nguyên bản là minh chứng cho sự sang trọng không cần phô trương.',
      images: ['/uploads/products/leather_bespoke/leather_05.jpg'],
      productIdx: null,
    },

    // Chrono & Co.
    {
      sellerIdx: 2,
      content:
        '⌚ Trái tim cơ khí chính xác: Giới thiệu cỗ máy Automatic Heritage Sapphire 41mm.\n\nVỏ thép 316L hoàn thiện phay xước tinh xảo kết hợp mặt kính Sapphire chống lóa hai mặt. Một biểu tượng vượt thời gian trên cổ tay quý ông lịch lãm.',
      images: [
        '/uploads/products/jewelry_watches/jewel_01.jpg',
        '/uploads/products/jewelry_watches/jewel_02.jpg',
      ],
      productIdx: 6,
    },
    {
      sellerIdx: 2,
      content:
        '👑 ĐẶC QUYỀN THÀNH VIÊN: Dành tặng dịch vụ bảo dưỡng và đánh bóng miễn phí trọn đời cho 20 khách hàng đầu tiên sở hữu đồng hồ trong tháng này.\n\nĐồng thời tặng kèm hộp xoay đồng hồ bọc da cao cấp khi thanh toán trực tiếp.',
      images: ['/uploads/products/jewelry_watches/jewel_08.jpg'],
      productIdx: null,
    },

    // Maison de L'Arôme
    {
      sellerIdx: 3,
      content:
        '🌿 Tuyệt tác hương thơm mùa thu: Santal & Amberwood Extrait de Parfum 100ml.\n\nSự hòa quyện hoàn hảo giữa hương gỗ tuyết tùng hun khói, nhựa hổ phách ấm áp và hoa nhài đêm Grasse. Mùi hương của sự sang trọng bí ẩn và cuốn hút đầy tinh tế.',
      images: [
        '/uploads/products/scent_tea/scent_01.jpg',
        '/uploads/products/scent_tea/scent_02.jpg',
      ],
      productIdx: 9,
    },

    // Nordic Minimal Living
    {
      sellerIdx: 4,
      content:
        '🏛️ Tinh thần tối giản trong kiến trúc nội thất: Đèn sàn điêu khắc đá Travertine tự nhiên.\n\nĐá vôi Travertine nguyên khối với những lỗ khí tự nhiên độc bản kết hợp ánh sáng 3000K dịu nhẹ, biến không gian sống thành phòng trưng bày nghệ thuật đương đại.',
      images: ['/uploads/products/decor_ceramics/decor_01.jpg'],
      productIdx: 12,
    },
  ];

  for (const post of luxuryPosts) {
    await prisma.sellerPost.create({
      data: {
        sellerId: createdSellers[post.sellerIdx].id,
        content: post.content,
        images: post.images,
        productIds:
          post.productIdx === null ? [] : [createdProducts[post.productIdx].id],
      },
    });
  }

  // ── Follow relationships ─────────────────────────────────────────────────
  console.log('  → Tạo liên kết theo dõi cho tài khoản của bạn...');
  for (let i = 0; i < 3; i++) {
    await prisma.sellerFollow.create({
      data: { followerId: mainUser.id, sellerId: createdSellers[i].id },
    });
  }

  // ── Wallets ──────────────────────────────────────────────────────────────
  console.log('  → Cấp số dư ví cho các thương hiệu...');
  for (const s of createdSellers) {
    await prisma.wallet.create({
      // Số dư cấp sẵn phải đi kèm bút toán OPENING, nếu không đối soát sẽ báo "số dư ≠ tổng bút toán".
      data: {
        userId: s.id,
        balance: 15000000,
        transactions: {
          create: {
            type: 'OPENING',
            amount: 15000000,
            balanceAfter: 15000000,
          },
        },
      },
    });
  }

  // ── User Address ─────────────────────────────────────────────────────────
  await prisma.user.update({
    where: { id: mainUser.id },
    data: {
      addresses: [
        {
          id: 1,
          fullName: 'Nguyễn Tấn Minh',
          phone: '0901234567',
          province: 'Hồ Chí Minh',
          provinceCode: 'HO_CHI_MINH',
          district: 'Quận 1',
          ward: 'Phường Bến Nghé',
          detail: 'Penthouse 18, Tòa nhà Saigon Landmark, Đường Lê Lợi',
          isDefault: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
    },
  });

  console.log('\n✨ Dữ liệu Luxury Marketplace đã được khởi tạo hoàn hảo!');
  console.log('📋 Tài khoản đăng nhập:');
  console.log('  🔑 Admin  : admin@gmail.com        / Admin123!');
  console.log('  👤 Bạn    : minhnt2510@gmail.com   / Minh123!');
  console.log(
    '  🏪 Seller1: maison@atelier.com     / Seller123! (Atelier Maison de Soie)',
  );
  console.log(
    '  🏪 Seller2: heritage@oxford.com    / Seller123! (Oxford & Heritage Leather)',
  );
  console.log(
    '  🏪 Seller3: chrono@heritage.com    / Seller123! (Chrono & Co. Horlogerie)',
  );
  console.log(
    '  🏪 Seller4: larome@perfume.com     / Seller123! (Maison de L’Arôme)',
  );
  console.log(
    '  🏪 Seller5: nordic@living.com      / Seller123! (Nordic Art & Living)',
  );
  // Bút toán tồn đầu kỳ: SKU.stock ở trên được ghi thẳng, sổ kho phải khớp (trang Công việc nền đối chiếu).
  await prisma.$executeRaw`
    INSERT INTO "InventoryMovement" ("skuId", "type", "quantity", "refType", "refId", "createdAt")
    SELECT s."id", 'ADJUST', s."stock" - COALESCE(SUM(m."quantity"), 0), 'OPENING', s."id", NOW()
      FROM "SKU" s LEFT JOIN "InventoryMovement" m ON m."skuId" = s."id"
     GROUP BY s."id", s."stock"
    HAVING s."stock" <> COALESCE(SUM(m."quantity"), 0)
    ON CONFLICT ("type", "refType", "refId", "skuId") DO NOTHING`;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
