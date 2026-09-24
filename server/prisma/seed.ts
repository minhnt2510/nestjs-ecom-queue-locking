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
 *   User1  : buyer1@gmail.com       / User123!
 *   User2  : buyer2@gmail.com       / User123!
 */

import { PrismaClient, SellerPostType } from '../generated/prisma/client.js';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcrypt';
import 'dotenv/config';

const adapter = new PrismaPg({ connectionString: process.env['DATABASE_URL'] });
const prisma = new PrismaClient({ adapter });

const hash = (pwd: string) => bcrypt.hash(pwd, 10);

const ALL_PERMISSIONS = [
  { name: 'role:read', description: 'Xem role', path: '/roles', method: 'GET' },
  { name: 'role:create', description: 'Tạo role', path: '/roles', method: 'POST' },
  { name: 'role:update', description: 'Sửa role', path: '/roles/:id', method: 'PUT' },
  { name: 'role:delete', description: 'Xóa role', path: '/roles/:id', method: 'DELETE' },
  { name: 'role:assign', description: 'Gán role', path: '/roles/assign', method: 'POST' },
  { name: 'permission:read', description: 'Xem permission', path: '/permissions', method: 'GET' },
  { name: 'permission:create', description: 'Tạo permission', path: '/permissions', method: 'POST' },
  { name: 'permission:update', description: 'Sửa permission', path: '/permissions/:id', method: 'PUT' },
  { name: 'permission:delete', description: 'Xóa permission', path: '/permissions/:id', method: 'DELETE' },
  { name: 'language:create', description: 'Tạo ngôn ngữ', path: '/languages', method: 'POST' },
  { name: 'language:update', description: 'Sửa ngôn ngữ', path: '/languages/:id', method: 'PUT' },
  { name: 'language:delete', description: 'Xóa ngôn ngữ', path: '/languages/:id', method: 'DELETE' },
  { name: 'user:read', description: 'Xem user', path: '/users', method: 'GET' },
  { name: 'user:create', description: 'Tạo user', path: '/users', method: 'POST' },
  { name: 'user:update', description: 'Sửa user', path: '/users/:id', method: 'PUT' },
  { name: 'user:delete', description: 'Xóa user', path: '/users/:id', method: 'DELETE' },
  { name: 'brand:read', description: 'Xem brand', path: '/brands', method: 'GET' },
  { name: 'brand:create', description: 'Tạo brand', path: '/brands', method: 'POST' },
  { name: 'brand:update', description: 'Sửa brand', path: '/brands/:id', method: 'PUT' },
  { name: 'brand:delete', description: 'Xóa brand', path: '/brands/:id', method: 'DELETE' },
  { name: 'category:read', description: 'Xem danh mục', path: '/categories', method: 'GET' },
  { name: 'category:create', description: 'Tạo danh mục', path: '/categories', method: 'POST' },
  { name: 'category:update', description: 'Sửa danh mục', path: '/categories/:id', method: 'PUT' },
  { name: 'category:delete', description: 'Xóa danh mục', path: '/categories/:id', method: 'DELETE' },
  { name: 'product:read', description: 'Xem sản phẩm', path: '/products', method: 'GET' },
  { name: 'product:create', description: 'Tạo sản phẩm', path: '/products', method: 'POST' },
  { name: 'product:update', description: 'Sửa sản phẩm', path: '/products/:id', method: 'PUT' },
  { name: 'product:delete', description: 'Xóa sản phẩm', path: '/products/:id', method: 'DELETE' },
  { name: 'product:moderate', description: 'Duyệt sản phẩm', path: '/products/:id/moderate', method: 'POST' },
  { name: 'cart:read', description: 'Xem giỏ hàng', path: '/cart', method: 'GET' },
  { name: 'cart:create', description: 'Thêm giỏ hàng', path: '/cart', method: 'POST' },
  { name: 'cart:update', description: 'Sửa giỏ hàng', path: '/cart/:id', method: 'PUT' },
  { name: 'cart:delete', description: 'Xóa giỏ hàng', path: '/cart/:id', method: 'DELETE' },
  { name: 'order:read', description: 'Xem đơn hàng', path: '/orders', method: 'GET' },
  { name: 'order:create', description: 'Tạo đơn hàng', path: '/orders', method: 'POST' },
  { name: 'order:cancel', description: 'Hủy đơn hàng', path: '/orders/:id/cancel', method: 'POST' },
  { name: 'order:updateStatus', description: 'Cập nhật trạng thái đơn', path: '/orders/:id/status', method: 'PUT' },
  { name: 'order:manage', description: 'Quản lý đơn (seller)', path: '/orders/manage', method: 'GET' },
  { name: 'review:read', description: 'Xem đánh giá', path: '/reviews', method: 'GET' },
  { name: 'review:create', description: 'Tạo đánh giá', path: '/reviews', method: 'POST' },
  { name: 'review:delete', description: 'Xóa đánh giá', path: '/reviews/:id', method: 'DELETE' },
  { name: 'review:reply', description: 'Trả lời đánh giá', path: '/reviews/:id/reply', method: 'POST' },
  { name: 'wishlist:read', description: 'Xem wishlist', path: '/wishlists', method: 'GET' },
  { name: 'wishlist:create', description: 'Thêm wishlist', path: '/wishlists', method: 'POST' },
  { name: 'wishlist:delete', description: 'Xóa wishlist', path: '/wishlists/:id', method: 'DELETE' },
  { name: 'promotion:read', description: 'Xem khuyến mãi', path: '/promotions', method: 'GET' },
  { name: 'promotion:create', description: 'Tạo khuyến mãi', path: '/promotions', method: 'POST' },
  { name: 'promotion:update', description: 'Sửa khuyến mãi', path: '/promotions/:id', method: 'PUT' },
  { name: 'promotion:delete', description: 'Xóa khuyến mãi', path: '/promotions/:id', method: 'DELETE' },
  { name: 'finance:read', description: 'Xem tài chính', path: '/finance', method: 'GET' },
  { name: 'finance:withdraw', description: 'Rút tiền', path: '/finance/withdraw', method: 'POST' },
  { name: 'finance:manage', description: 'Quản lý tài chính (admin)', path: '/finance/manage', method: 'GET' },
  { name: 'analytics:read', description: 'Xem thống kê', path: '/analytics', method: 'GET' },
  { name: 'subAccount:read', description: 'Xem tài khoản phụ', path: '/sub-accounts', method: 'GET' },
  { name: 'subAccount:create', description: 'Tạo tài khoản phụ', path: '/sub-accounts', method: 'POST' },
  { name: 'subAccount:update', description: 'Sửa tài khoản phụ', path: '/sub-accounts/:id', method: 'PUT' },
  { name: 'subAccount:delete', description: 'Xóa tài khoản phụ', path: '/sub-accounts/:id', method: 'DELETE' },
  { name: 'notification:read', description: 'Xem thông báo', path: '/notifications', method: 'GET' },
  { name: 'notification:manage', description: 'Quản lý thông báo', path: '/notifications/manage', method: 'POST' },
  { name: 'address:read', description: 'Xem địa chỉ', path: '/addresses', method: 'GET' },
  { name: 'address:create', description: 'Tạo địa chỉ', path: '/addresses', method: 'POST' },
  { name: 'address:update', description: 'Sửa địa chỉ', path: '/addresses/:id', method: 'PUT' },
  { name: 'address:delete', description: 'Xóa địa chỉ', path: '/addresses/:id', method: 'DELETE' },
];

const SELLER_PERMS = [
  'product:read','product:create','product:update','product:delete',
  'order:read','order:manage','order:updateStatus',
  'review:read','review:reply',
  'wishlist:read','wishlist:create','wishlist:delete',
  'promotion:read','promotion:create','promotion:update','promotion:delete',
  'finance:read','finance:withdraw',
  'analytics:read',
  'subAccount:read','subAccount:create','subAccount:update','subAccount:delete',
  'notification:read',
];

const USER_PERMS = [
  'cart:read','cart:create','cart:update','cart:delete',
  'order:read','order:create','order:cancel',
  'review:read','review:create','review:delete',
  'wishlist:read','wishlist:create','wishlist:delete',
  'notification:read',
  'address:read','address:create','address:update','address:delete',
];

async function main() {
  console.log('🏛️ Bắt đầu khởi tạo dữ liệu Luxury Marketplace...');

  // Xóa sạch dữ liệu cũ theo đúng thứ tự ràng buộc
  await prisma.sellerPost.deleteMany();
  await prisma.sellerFollow.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.orderHistory.deleteMany();
  await prisma.productSKUSnapshot.deleteMany();
  await prisma.order.deleteMany();
  await prisma.paymentIntentItem.deleteMany();
  await prisma.paymentIntent.deleteMany();
  await prisma.productView.deleteMany();
  await prisma.review.deleteMany();
  await prisma.wishlistItem.deleteMany();
  await prisma.sKU.deleteMany();
  await prisma.variantOption.deleteMany();
  await prisma.variant.deleteMany();
  await prisma.productsCategory.deleteMany();
  await prisma.productTranslation.deleteMany();
  await prisma.product.deleteMany();
  await prisma.categoryTranslation.deleteMany();
  await prisma.category.deleteMany();
  await prisma.brandTranslation.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.userAddress.deleteMany();
  await prisma.wallet.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.device.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.shopSetting.deleteMany();
  await prisma.user.deleteMany();
  await prisma.permissionsRole.deleteMany();
  await prisma.role.deleteMany();
  await prisma.permission.deleteMany();
  await prisma.language.deleteMany();

  // ── Permissions & Roles ──────────────────────────────────────────────────
  console.log('  → Thiết lập quyền & vai trò...');
  await prisma.permission.createMany({ data: ALL_PERMISSIONS, skipDuplicates: true });
  const allPerms = await prisma.permission.findMany();
  const permMap = new Map(allPerms.map((p) => [p.name, p.id]));

  const adminRole = await prisma.role.create({
    data: {
      id: 1, name: 'ADMIN', description: 'Quản trị viên nền tảng',
      permissions: { create: allPerms.map((p) => ({ permissionId: p.id })) },
    },
  });

  const sellerRole = await prisma.role.create({
    data: {
      id: 2, name: 'SELLER', description: 'Thương hiệu / Nghệ nhân bán hàng',
      permissions: {
        create: SELLER_PERMS.filter((n) => permMap.has(n)).map((n) => ({ permissionId: permMap.get(n)! })),
      },
    },
  });

  const userRole = await prisma.role.create({
    data: {
      id: 3, name: 'USER', description: 'Khách hàng thành viên',
      permissions: {
        create: USER_PERMS.filter((n) => permMap.has(n)).map((n) => ({ permissionId: permMap.get(n)! })),
      },
    },
  });

  const lang = await prisma.language.create({
    data: { name: 'Tiếng Việt', code: 'vi' },
  });

  // ── Admin & User của bạn ────────────────────────────────────────────────
  console.log('  → Tạo tài khoản Admin và tài khoản thành viên của bạn...');
  await prisma.user.create({
    data: {
      email: 'admin@gmail.com',
      name: 'Curator Admin',
      password: await hash('Admin123!'),
      phoneNumber: '0900000000',
      roleId: adminRole.id,
      status: 'ACTIVE',
    },
  });

  const mainUser = await prisma.user.create({
    data: {
      email: 'minhnt2510@gmail.com',
      name: 'Nguyễn Tấn Minh',
      password: await hash('Minh123!'),
      phoneNumber: '0901234567',
      roleId: userRole.id,
      status: 'ACTIVE',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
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
      avatar: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=400&q=80',
      banner: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1200&q=85',
      logo: 'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=400&q=80',
      description: 'Xưởng may đo lụa tơ tằm thủ công, áo dài cách tân và váy đầm thiết kế thanh lịch, gìn giữ nét duyên dáng Việt Nam.',
    },
    {
      email: 'heritage@oxford.com',
      name: 'Đồ Da Thủ Công Hồn Xưa',
      shopName: 'Đồ Da Thủ Công Hồn Xưa',
      phoneNumber: '0922002233',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
      banner: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=1200&q=85',
      logo: 'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=400&q=80',
      description: 'Chế tác đồ da mộc thủ công từ da thảo mộc cao cấp. Từng đường kim mũi chỉ khâu tay tinh tế, bền bỉ theo năm tháng.',
    },
    {
      email: 'chrono@heritage.com',
      name: 'Trang Sức Bạc Tinh Khôi',
      shopName: 'Trang Sức Bạc Tinh Khôi',
      phoneNumber: '0933003344',
      avatar: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=400&q=80',
      banner: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=1200&q=85',
      logo: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=400&q=80',
      description: 'Trang sức bạc 925 thủ công và đá ngọc tự nhiên, thiết kế tối giản, tinh tế cho người yêu phong cách thanh lịch.',
    },
    {
      email: 'larome@perfume.com',
      name: 'Trà Hương Việt Cổ Truyền',
      shopName: 'Trà Hương Việt Cổ Truyền',
      phoneNumber: '0944004455',
      avatar: 'https://images.unsplash.com/photo-1508214751196-bcfd4ca60f91?w=400&q=80',
      banner: 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=1200&q=85',
      logo: 'https://images.unsplash.com/photo-1547887537-6158d64c35b3?w=400&q=80',
      description: 'Tuyển chọn các dòng trà sen Tây Hồ ướp bông gạo, Shan Tuyết cổ thụ Hà Giang và trà thảo mộc tự nhiên thơm ngọt thanh tao.',
    },
    {
      email: 'nordic@living.com',
      name: 'Gốm Mộc Sài Gòn',
      shopName: 'Gốm Mộc Sài Gòn',
      phoneNumber: '0955005566',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&q=80',
      banner: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=1200&q=85',
      logo: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?w=400&q=80',
      description: 'Sản phẩm gốm mộc vuốt tay thủ công men hỏa biến, mang vẻ đẹp tự nhiên, mộc mạc và ấm áp cho không gian sống.',
    },
  ];

  const createdSellers: any[] = [];
  for (const s of luxurySellers) {
    const { banner, description, logo, ...userData } = s;
    const seller = await prisma.user.create({
      data: {
        ...userData,
        password: await hash('Seller123!'),
        roleId: sellerRole.id,
        status: 'ACTIVE',
        avatar: userData.avatar,
        shopSetting: {
          create: { banner, description, logo, vacationMode: false },
        },
      },
    });
    createdSellers.push(seller);
  }

  // ── Categories & Brands ──────────────────────────────────────────────────
  console.log('  → Tạo danh mục thương mại điện tử cao cấp...');
  const brand = await prisma.brand.create({
    data: { logo: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200&q=80' },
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
    const cat = await prisma.category.create({
      data: {
        translations: {
          create: { languageId: lang.id, name, description: `Bộ sưu tập ${name} cao cấp` },
        },
      },
    });
    createdCategories.push(cat);
  }

  // ── Products (Luxury E-commerce) ─────────────────────────────────────────
  console.log('  → Tạo danh mục sản phẩm thời trang, công nghệ, đồng hồ, nội thất cao cấp...');
  const luxuryProducts = [
    // Shop 1: Thời trang cao cấp
    {
      name: 'Đầm Lụa Dạ Hội Satin Silk Sang Trọng',
      desc: 'Được dệt từ 100% tơ tằm Mulberry thượng hạng, đường may ẩn giấu thủ công, tôn vinh nét đẹp thanh tao quý phái.',
      price: 4850000,
      sellerIdx: 0,
      catIdx: 0,
      images: [
        'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&q=80',
        'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&q=80',
      ],
    },
    {
      name: 'Áo Măng Tô Cashmere Dáng Dài Thu Đông',
      desc: 'Chất liệu len Cashmere nhập khẩu mềm mịn tuyệt đối, ve áo cổ điển thanh lịch, khả năng giữ ấm hoàn hảo.',
      price: 8900000,
      sellerIdx: 0,
      catIdx: 0,
      images: [
        'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&q=80',
        'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80',
      ],
    },
    {
      name: 'Bộ Blazer Tweed Dệt Thủ Công Haute Couture',
      desc: 'Dệt sợi tweed kim tuyến tinh xảo, cúc mạ vàng chạm khắc thủ công, tạo nên phom dáng chuẩn mực sang trọng.',
      price: 6200000,
      sellerIdx: 0,
      catIdx: 0,
      images: [
        'https://images.unsplash.com/photo-1550614000-4895a10e1bfd?w=800&q=80',
      ],
    },

    // Shop 2: Đồ da thủ công
    {
      name: 'Giày Da Oxford Bespoke Da Bò Pháp Khâu Tay',
      desc: 'Chế tác thủ công hơn 40 giờ từ da bê Box Calf tuyển chọn, cấu trúc Goodyear Welted bền bỉ trường tồn cùng thời gian.',
      price: 5600000,
      sellerIdx: 1,
      catIdx: 1,
      images: [
        'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&q=80',
        'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80',
      ],
    },
    {
      name: 'Túi Xách Duffle Da Bò Pull-up Cao Cấp',
      desc: 'Da bò thuộc sáp nguyên tấm dày dặn, khóa đồng nguyên khối phủ patina cổ điển, lý tưởng cho những chuyến công tác.',
      price: 7200000,
      sellerIdx: 1,
      catIdx: 1,
      images: [
        'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
      ],
    },
    {
      name: 'Ví Dài Cầm Tay Da Epsom Khâu Tay Tinh Tế',
      desc: 'Bề mặt dập vân Epsom chống trầy xước, lót da dê Chèvre mềm mại, đựng vừa vặn điện thoại và thẻ ngân hàng.',
      price: 2400000,
      sellerIdx: 1,
      catIdx: 1,
      images: [
        'https://images.unsplash.com/photo-1627123424574-724758594e93?w=800&q=80',
      ],
    },

    // Shop 3: Đồng hồ & Trang sức
    {
      name: 'Đồng Hồ Cơ Automatic Heritage Sapphire 41mm',
      desc: 'Mặt kính Sapphire nguyên khối chống trầy, bộ máy Automatic 28.800 vph dự trữ cót 48h, vỏ thép 316L đánh bóng satin.',
      price: 18500000,
      sellerIdx: 2,
      catIdx: 2,
      images: [
        'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&q=80',
        'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=800&q=80',
      ],
    },
    {
      name: 'Kính Mát Aviator Gọng Titanium Mạ Vàng 18K',
      desc: 'Gọng titanium siêu nhẹ mạ vàng 18K bền màu, tròng kính phân cực chống tia UV400 bảo vệ mắt tuyệt đối.',
      price: 4200000,
      sellerIdx: 2,
      catIdx: 2,
      images: [
        'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=800&q=80',
      ],
    },
    {
      name: 'Bút Ký Kim Loại Mạ Vàng Chạm Khắc Guilloché',
      desc: 'Thân bút chế tác bằng kim loại quý mạ vàng, ngòi bút êm ái thích hợp cho ký kết hợp đồng và quà tặng doanh nhân.',
      price: 3100000,
      sellerIdx: 2,
      catIdx: 2,
      images: [
        'https://images.unsplash.com/photo-1583485088034-697b5bc54ccd?w=800&q=80',
      ],
    },

    // Shop 4: Nước hoa & Mỹ phẩm Niche
    {
      name: 'Nước Hoa Niche Santal & Amberwood Extrait 100ml',
      desc: 'Tầng hương trầm ấm từ gỗ tuyết tùng Virginia, hổ phách phương Đông và hoa nhài Sambac. Độ lưu hương trên 12 giờ.',
      price: 3800000,
      sellerIdx: 3,
      catIdx: 3,
      images: [
        'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800&q=80',
        'https://images.unsplash.com/photo-1547887537-6158d64c35b3?w=800&q=80',
      ],
    },
    {
      name: 'Serum Tinh Chất Vàng 24K Pure Gold Cell Rebirth',
      desc: 'Vụn vàng 24K nguyên chất kết hợp Hyaluronic Acid đa phân tử giúp phục hồi làn da căng bóng và làm chậm lão hóa.',
      price: 2650000,
      sellerIdx: 3,
      catIdx: 3,
      images: [
        'https://images.unsplash.com/photo-1608248597359-2ff9ec1d0f50?w=800&q=80',
      ],
    },
    {
      name: 'Nến Thơm Cao Cấp Tinh Dầu Oải Hương & Vanilla Grasse',
      desc: 'Sáp đậu nành tự nhiên 100%, bấc gỗ không khói tạo tiếng nổ êm dịu, mang lại không gian thư giãn như spa 5 sao.',
      price: 1200000,
      sellerIdx: 3,
      catIdx: 3,
      images: [
        'https://images.unsplash.com/photo-1603006905003-be475563bc59?w=800&q=80',
      ],
    },

    // Shop 5: Nội thất & Decor
    {
      name: 'Đèn Sàn Điêu Khắc Đá Travertine Nguyên Khối',
      desc: 'Chân đế đá vôi Travertine tự nhiên cắt gọt thủ công, chao đèn vải lanh dệt mộc phát ra ánh sáng vàng ấm cúng.',
      price: 6800000,
      sellerIdx: 4,
      catIdx: 4,
      images: [
        'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80',
      ],
    },
    {
      name: 'Bình Gốm Nghệ Thuật Wabi-Sabi Men Hỏa Biến',
      desc: 'Nung củi nhiệt độ cao tạo nên bề mặt thô mộc độc bản, nét đẹp tôn vinh sự bất toàn đầy chất thơ phương Đông.',
      price: 1850000,
      sellerIdx: 4,
      catIdx: 4,
      images: [
        'https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?w=800&q=80',
      ],
    },
    {
      name: 'Thảm Dệt Tay Sợi Len Cừu Tự Nhiên Scandinavia',
      desc: 'Dệt tay từ sợi len cừu không nhuộm hóa chất, độ đàn hồi êm ái, nâng tầm không gian phòng khách hiện đại.',
      price: 5400000,
      sellerIdx: 4,
      catIdx: 4,
      images: [
        'https://images.unsplash.com/photo-1600121848594-d8644e57abab?w=800&q=80',
      ],
    },
  ];

  const createdProducts: any[] = [];
  for (const [i, p] of luxuryProducts.entries()) {
    const seller = createdSellers[p.sellerIdx];
    const cat = createdCategories[p.catIdx];
    const prod = await prisma.product.create({
      data: {
        basePrice: p.price,
        virtualPrice: Math.round(p.price * 1.15),
        sku: `LUX-${Date.now()}-${i + 1}`,
        isPublic: true,
        moderationStatus: 'APPROVED',
        brandId: brand.id,
        createdById: seller.id,
        translations: {
          create: { languageId: lang.id, name: p.name, description: p.desc },
        },
        categories: { create: { categoryId: cat.id } },
        skus: {
          create: {
            value: 'Phiên bản tiêu chuẩn',
            price: p.price,
            stock: 25,
            images: p.images, // JSON array
            createdById: seller.id,
          },
        },
      },
    });
    createdProducts.push(prod);
  }

  // ── Seller Posts (Luxury Editorial Style) ─────────────────────────────────
  console.log('  → Tạo bài đăng nhật ký thương hiệu phong cách Editorial cao cấp...');
  const luxuryPosts = [
    // Atelier Maison de Soie
    {
      sellerIdx: 0,
      type: SellerPostType.NEW_PRODUCT,
      content: '✨ Kiệt tác mới nhất từ xưởng may: Đầm lụa dạ hội Satin Silk màu Champagne quý phái.\n\nTừng mét vải tơ tằm Mulberry được tuyển chọn kỹ lưỡng, đường may giấu chỉ tinh xảo giúp ôm trọn vóc dáng kiêu kỳ của quý cô. Số lượng giới hạn 15 thiết kế trong mùa lễ hội năm nay.',
      images: [
        'https://images.unsplash.com/photo-1566174053879-31528523f8ae?w=800&q=80',
        'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=800&q=80',
      ],
      productIdx: 0,
    },
    {
      sellerIdx: 0,
      type: SellerPostType.STORY,
      content: '🧵 Hậu trường xưởng may: Hơn 50 giờ làm việc tỉ mỉ của các nghệ nhân đính kết.\n\nĐối với Atelier Maison de Soie, mỗi chiếc đầm không đơn thuần là trang phục, mà là tác phẩm nghệ thuật tôn vinh tay nghề thủ công Việt Nam đương đại.',
      images: [
        'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=800&q=80',
        'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=800&q=80',
      ],
      productIdx: null,
    },

    // Oxford & Heritage Craft
    {
      sellerIdx: 1,
      type: SellerPostType.NEW_PRODUCT,
      content: '👞 Đẳng cấp quý ông cổ điển: Dòng giày Oxford Bespoke da bê Box Calf Pháp vừa hoàn thiện.\n\nCấu trúc Goodyear Welted trứ danh cho phép thay đế linh hoạt, cùng công nghệ thuộc da thảo mộc tạo nên ánh màu Patina biến chuyển độc nhất theo từng bước chân của chủ nhân.',
      images: [
        'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=800&q=80',
        'https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80',
      ],
      productIdx: 3,
    },
    {
      sellerIdx: 1,
      type: SellerPostType.STORY,
      content: '🪵 Nghệ thuật thuộc da tự nhiên: Chúng tôi chỉ chọn những tấm da bò đực tốt nhất từ các xưởng thuộc da gia đình lâu đời ở Florence, Ý.\n\nChính hương thơm tự nhiên và độ dẻo dai nguyên bản là minh chứng cho sự sang trọng không cần phô trương.',
      images: [
        'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=80',
      ],
      productIdx: null,
    },

    // Chrono & Co.
    {
      sellerIdx: 2,
      type: SellerPostType.NEW_PRODUCT,
      content: '⌚ Trái tim cơ khí chính xác: Giới thiệu cỗ máy Automatic Heritage Sapphire 41mm.\n\nVỏ thép 316L hoàn thiện phay xước tinh xảo kết hợp mặt kính Sapphire chống lóa hai mặt. Một biểu tượng vượt thời gian trên cổ tay quý ông lịch lãm.',
      images: [
        'https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=800&q=80',
        'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=800&q=80',
      ],
      productIdx: 6,
    },
    {
      sellerIdx: 2,
      type: SellerPostType.ANNOUNCEMENT,
      content: '👑 ĐẶC QUYỀN THÀNH VIÊN: Dành tặng dịch vụ bảo dưỡng và đánh bóng miễn phí trọn đời cho 20 khách hàng đầu tiên sở hữu đồng hồ trong tháng này.\n\nĐồng thời tặng kèm hộp xoay đồng hồ bọc da cao cấp khi thanh toán trực tiếp.',
      images: [
        'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?w=800&q=80',
      ],
      productIdx: null,
    },

    // Maison de L'Arôme
    {
      sellerIdx: 3,
      type: SellerPostType.NEW_PRODUCT,
      content: '🌿 Tuyệt tác hương thơm mùa thu: Santal & Amberwood Extrait de Parfum 100ml.\n\nSự hòa quyện hoàn hảo giữa hương gỗ tuyết tùng hun khói, nhựa hổ phách ấm áp và hoa nhài đêm Grasse. Mùi hương của sự sang trọng bí ẩn và cuốn hút đầy tinh tế.',
      images: [
        'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800&q=80',
        'https://images.unsplash.com/photo-1547887537-6158d64c35b3?w=800&q=80',
      ],
      productIdx: 9,
    },

    // Nordic Minimal Living
    {
      sellerIdx: 4,
      type: SellerPostType.NEW_PRODUCT,
      content: '🏛️ Tinh thần tối giản trong kiến trúc nội thất: Đèn sàn điêu khắc đá Travertine tự nhiên.\n\nĐá vôi Travertine nguyên khối với những lỗ khí tự nhiên độc bản kết hợp ánh sáng 3000K dịu nhẹ, biến không gian sống thành phòng trưng bày nghệ thuật đương đại.',
      images: [
        'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=800&q=80',
      ],
      productIdx: 12,
    },
  ];

  for (const post of luxuryPosts) {
    await prisma.sellerPost.create({
      data: {
        sellerId: createdSellers[post.sellerIdx].id,
        type: post.type,
        content: post.content,
        images: post.images,
        productId: post.productIdx !== null ? createdProducts[post.productIdx].id : null,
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
      data: { userId: s.id, balance: 15000000 },
    });
  }

  // ── User Address ─────────────────────────────────────────────────────────
  await prisma.userAddress.create({
    data: {
      userId: mainUser.id,
      fullName: 'Nguyễn Tấn Minh',
      phone: '0901234567',
      province: 'Hồ Chí Minh',
      district: 'Quận 1',
      ward: 'Phường Bến Nghé',
      detail: 'Penthouse 18, Tòa nhà Saigon Landmark, Đường Lê Lợi',
      isDefault: true,
    },
  });

  console.log('\n✨ Dữ liệu Luxury Marketplace đã được khởi tạo hoàn hảo!');
  console.log('📋 Tài khoản đăng nhập:');
  console.log('  🔑 Admin  : admin@gmail.com        / Admin123!');
  console.log('  👤 Bạn    : minhnt2510@gmail.com   / Minh123!');
  console.log('  🏪 Seller1: maison@atelier.com     / Seller123! (Atelier Maison de Soie)');
  console.log('  🏪 Seller2: heritage@oxford.com    / Seller123! (Oxford & Heritage Leather)');
  console.log('  🏪 Seller3: chrono@heritage.com    / Seller123! (Chrono & Co. Horlogerie)');
  console.log('  🏪 Seller4: larome@perfume.com     / Seller123! (Maison de L’Arôme)');
  console.log('  🏪 Seller5: nordic@living.com      / Seller123! (Nordic Art & Living)');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
