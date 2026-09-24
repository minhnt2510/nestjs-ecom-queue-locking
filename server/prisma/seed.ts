/**
 * Seed script — Seller Social Feed Marketplace
 * Chạy: npx ts-node prisma/seed.ts  (hoặc qua prisma db seed)
 *
 * Tài khoản quan trọng sau seed:
 *   Admin  : admin@gmail.com        / Admin123!
 *   Bạn    : minhnt2510@gmail.com   / Minh123!
 *   Seller1: shopthoisang@gmail.com / Seller123!
 *   Seller2: shopgiay@gmail.com     / Seller123!
 *   Seller3: shopbanh@gmail.com     / Seller123!
 *   Seller4: shopdecor@gmail.com    / Seller123!
 *   Seller5: shoptech@gmail.com     / Seller123!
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

// ---------------------------------------------------------------------------
// 1. PERMISSIONS & ROLES
// ---------------------------------------------------------------------------
const ALL_PERMISSIONS = [
  // role
  { name: 'role:read', description: 'Xem role', path: '/roles', method: 'GET' },
  { name: 'role:create', description: 'Tạo role', path: '/roles', method: 'POST' },
  { name: 'role:update', description: 'Sửa role', path: '/roles/:id', method: 'PUT' },
  { name: 'role:delete', description: 'Xóa role', path: '/roles/:id', method: 'DELETE' },
  { name: 'role:assign', description: 'Gán role', path: '/roles/assign', method: 'POST' },
  // permission
  { name: 'permission:read', description: 'Xem permission', path: '/permissions', method: 'GET' },
  { name: 'permission:create', description: 'Tạo permission', path: '/permissions', method: 'POST' },
  { name: 'permission:update', description: 'Sửa permission', path: '/permissions/:id', method: 'PUT' },
  { name: 'permission:delete', description: 'Xóa permission', path: '/permissions/:id', method: 'DELETE' },
  // language
  { name: 'language:create', description: 'Tạo ngôn ngữ', path: '/languages', method: 'POST' },
  { name: 'language:update', description: 'Sửa ngôn ngữ', path: '/languages/:id', method: 'PUT' },
  { name: 'language:delete', description: 'Xóa ngôn ngữ', path: '/languages/:id', method: 'DELETE' },
  // user
  { name: 'user:read', description: 'Xem user', path: '/users', method: 'GET' },
  { name: 'user:create', description: 'Tạo user', path: '/users', method: 'POST' },
  { name: 'user:update', description: 'Sửa user', path: '/users/:id', method: 'PUT' },
  { name: 'user:delete', description: 'Xóa user', path: '/users/:id', method: 'DELETE' },
  // brand
  { name: 'brand:read', description: 'Xem brand', path: '/brands', method: 'GET' },
  { name: 'brand:create', description: 'Tạo brand', path: '/brands', method: 'POST' },
  { name: 'brand:update', description: 'Sửa brand', path: '/brands/:id', method: 'PUT' },
  { name: 'brand:delete', description: 'Xóa brand', path: '/brands/:id', method: 'DELETE' },
  // category
  { name: 'category:read', description: 'Xem danh mục', path: '/categories', method: 'GET' },
  { name: 'category:create', description: 'Tạo danh mục', path: '/categories', method: 'POST' },
  { name: 'category:update', description: 'Sửa danh mục', path: '/categories/:id', method: 'PUT' },
  { name: 'category:delete', description: 'Xóa danh mục', path: '/categories/:id', method: 'DELETE' },
  // product
  { name: 'product:read', description: 'Xem sản phẩm', path: '/products', method: 'GET' },
  { name: 'product:create', description: 'Tạo sản phẩm', path: '/products', method: 'POST' },
  { name: 'product:update', description: 'Sửa sản phẩm', path: '/products/:id', method: 'PUT' },
  { name: 'product:delete', description: 'Xóa sản phẩm', path: '/products/:id', method: 'DELETE' },
  { name: 'product:moderate', description: 'Duyệt sản phẩm', path: '/products/:id/moderate', method: 'POST' },
  // cart
  { name: 'cart:read', description: 'Xem giỏ hàng', path: '/cart', method: 'GET' },
  { name: 'cart:create', description: 'Thêm giỏ hàng', path: '/cart', method: 'POST' },
  { name: 'cart:update', description: 'Sửa giỏ hàng', path: '/cart/:id', method: 'PUT' },
  { name: 'cart:delete', description: 'Xóa giỏ hàng', path: '/cart/:id', method: 'DELETE' },
  // order
  { name: 'order:read', description: 'Xem đơn hàng', path: '/orders', method: 'GET' },
  { name: 'order:create', description: 'Tạo đơn hàng', path: '/orders', method: 'POST' },
  { name: 'order:cancel', description: 'Hủy đơn hàng', path: '/orders/:id/cancel', method: 'POST' },
  { name: 'order:updateStatus', description: 'Cập nhật trạng thái đơn', path: '/orders/:id/status', method: 'PUT' },
  { name: 'order:manage', description: 'Quản lý đơn (seller)', path: '/orders/manage', method: 'GET' },
  // review
  { name: 'review:read', description: 'Xem đánh giá', path: '/reviews', method: 'GET' },
  { name: 'review:create', description: 'Tạo đánh giá', path: '/reviews', method: 'POST' },
  { name: 'review:delete', description: 'Xóa đánh giá', path: '/reviews/:id', method: 'DELETE' },
  { name: 'review:reply', description: 'Trả lời đánh giá', path: '/reviews/:id/reply', method: 'POST' },
  // wishlist
  { name: 'wishlist:read', description: 'Xem wishlist', path: '/wishlists', method: 'GET' },
  { name: 'wishlist:create', description: 'Thêm wishlist', path: '/wishlists', method: 'POST' },
  { name: 'wishlist:delete', description: 'Xóa wishlist', path: '/wishlists/:id', method: 'DELETE' },
  // promotion
  { name: 'promotion:read', description: 'Xem khuyến mãi', path: '/promotions', method: 'GET' },
  { name: 'promotion:create', description: 'Tạo khuyến mãi', path: '/promotions', method: 'POST' },
  { name: 'promotion:update', description: 'Sửa khuyến mãi', path: '/promotions/:id', method: 'PUT' },
  { name: 'promotion:delete', description: 'Xóa khuyến mãi', path: '/promotions/:id', method: 'DELETE' },
  // finance
  { name: 'finance:read', description: 'Xem tài chính', path: '/finance', method: 'GET' },
  { name: 'finance:withdraw', description: 'Rút tiền', path: '/finance/withdraw', method: 'POST' },
  { name: 'finance:manage', description: 'Quản lý tài chính (admin)', path: '/finance/manage', method: 'GET' },
  // analytics
  { name: 'analytics:read', description: 'Xem thống kê', path: '/analytics', method: 'GET' },
  // subAccount
  { name: 'subAccount:read', description: 'Xem tài khoản phụ', path: '/sub-accounts', method: 'GET' },
  { name: 'subAccount:create', description: 'Tạo tài khoản phụ', path: '/sub-accounts', method: 'POST' },
  { name: 'subAccount:update', description: 'Sửa tài khoản phụ', path: '/sub-accounts/:id', method: 'PUT' },
  { name: 'subAccount:delete', description: 'Xóa tài khoản phụ', path: '/sub-accounts/:id', method: 'DELETE' },
  // notification
  { name: 'notification:read', description: 'Xem thông báo', path: '/notifications', method: 'GET' },
  { name: 'notification:manage', description: 'Quản lý thông báo', path: '/notifications/manage', method: 'POST' },
  // address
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
  console.log('🌱 Bắt đầu seed...');

  // ── Permissions ──────────────────────────────────────────────────────────
  console.log('  → Tạo permissions...');
  await prisma.permission.deleteMany();
  await prisma.permission.createMany({ data: ALL_PERMISSIONS, skipDuplicates: true });
  const allPerms = await prisma.permission.findMany();
  const permMap = new Map(allPerms.map((p) => [p.name, p.id]));

  // ── Roles ─────────────────────────────────────────────────────────────────
  console.log('  → Tạo roles...');
  await prisma.permissionsRole.deleteMany();
  await prisma.role.deleteMany();

  const adminRole = await prisma.role.create({
    data: {
      id: 1, name: 'ADMIN', description: 'Quản trị viên hệ thống',
      permissions: { create: allPerms.map((p) => ({ permissionId: p.id })) },
    },
  });

  const sellerRole = await prisma.role.create({
    data: {
      id: 2, name: 'SELLER', description: 'Người bán hàng',
      permissions: {
        create: SELLER_PERMS.filter((n) => permMap.has(n)).map((n) => ({ permissionId: permMap.get(n)! })),
      },
    },
  });

  const userRole = await prisma.role.create({
    data: {
      id: 3, name: 'USER', description: 'Người mua hàng',
      permissions: {
        create: USER_PERMS.filter((n) => permMap.has(n)).map((n) => ({ permissionId: permMap.get(n)! })),
      },
    },
  });

  // ── Language ──────────────────────────────────────────────────────────────
  const lang = await prisma.language.create({
    data: { name: 'Tiếng Việt', code: 'vi' },
  });

  // ── Admin account ─────────────────────────────────────────────────────────
  console.log('  → Tạo tài khoản admin...');
  const admin = await prisma.user.create({
    data: {
      email: 'admin@gmail.com',
      name: 'Admin',
      password: await hash('Admin123!'),
      phoneNumber: '0900000000',
      roleId: adminRole.id,
      status: 'ACTIVE',
    },
  });

  // ── Bạn (user chính) ─────────────────────────────────────────────────────
  console.log('  → Tạo tài khoản của bạn (minhnt2510)...');
  const mainUser = await prisma.user.create({
    data: {
      email: 'minhnt2510@gmail.com',
      name: 'Nguyễn Tấn Minh',
      password: await hash('Minh123!'),
      phoneNumber: '0901234567',
      roleId: userRole.id,
      status: 'ACTIVE',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=minhnt',
    },
  });

  // ── Sellers ───────────────────────────────────────────────────────────────
  console.log('  → Tạo 5 seller...');
  const sellersData = [
    {
      email: 'shopthoisang@gmail.com', name: 'Nguyễn Thị Lan',
      shopName: 'Shop Thời Trang Lan', phoneNumber: '0911111111',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=lan',
      banner: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80',
      description: 'Chuyên váy đầm, áo kiểu thời trang nữ. Hàng cập nhật mỗi tuần từ các xưởng may uy tín.',
      logo: 'https://api.dicebear.com/9.x/shapes/svg?seed=lan-shop',
    },
    {
      email: 'shopgiay@gmail.com', name: 'Trần Văn Hùng',
      shopName: 'Shop Giày Da Hùng', phoneNumber: '0922222222',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=hung',
      banner: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80',
      description: 'Giày da thủ công, giày sneaker chính hãng. Bảo hành 6 tháng, đổi trả 7 ngày.',
      logo: 'https://api.dicebear.com/9.x/shapes/svg?seed=hung-shop',
    },
    {
      email: 'shopbanh@gmail.com', name: 'Phạm Thị Mai',
      shopName: 'Tiệm Bánh Mai Hương', phoneNumber: '0933333333',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=mai',
      banner: 'https://images.unsplash.com/photo-1486427944299-d1955d23e34d?w=800&q=80',
      description: 'Bánh ngọt handmade, cake thiết kế theo yêu cầu. Giao hàng nội thành trong 2h.',
      logo: 'https://api.dicebear.com/9.x/shapes/svg?seed=mai-shop',
    },
    {
      email: 'shopdecor@gmail.com', name: 'Lê Minh Tuấn',
      shopName: 'Decor Nhà Đẹp Tuấn', phoneNumber: '0944444444',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=tuan',
      banner: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800&q=80',
      description: 'Đồ trang trí nội thất, cây cảnh văn phòng, đèn trang trí. Thiết kế theo phong cách Scandinavian.',
      logo: 'https://api.dicebear.com/9.x/shapes/svg?seed=tuan-shop',
    },
    {
      email: 'shoptech@gmail.com', name: 'Võ Thanh Bình',
      shopName: 'TechZone Bình', phoneNumber: '0955555555',
      avatar: 'https://api.dicebear.com/9.x/avataaars/svg?seed=binh',
      banner: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&q=80',
      description: 'Phụ kiện điện tử, thiết bị gaming, linh kiện máy tính. Bảo hành chính hãng 12 tháng.',
      logo: 'https://api.dicebear.com/9.x/shapes/svg?seed=binh-shop',
    },
  ];

  const sellers: any[] = [];
  for (const s of sellersData) {
    const { banner, description, logo, ...userData } = s;
    const seller = await prisma.user.create({
      data: {
        ...userData,
        password: await hash('Seller123!'),
        roleId: sellerRole.id,
        status: 'ACTIVE',
        shopSetting: {
          create: { banner, description, logo, vacationMode: false },
        },
      },
    });
    sellers.push(seller);
  }

  // ── Buyer users ───────────────────────────────────────────────────────────
  console.log('  → Tạo buyer users...');
  const buyers: any[] = [mainUser];
  const buyersExtra = [
    { email: 'buyer1@gmail.com', name: 'Trần Thị Hoa', phone: '0966666666', seed: 'hoa' },
    { email: 'buyer2@gmail.com', name: 'Nguyễn Văn Nam', phone: '0977777777', seed: 'nam' },
  ];
  for (const b of buyersExtra) {
    const buyer = await prisma.user.create({
      data: {
        email: b.email,
        name: b.name,
        password: await hash('User123!'),
        phoneNumber: b.phone,
        roleId: userRole.id,
        status: 'ACTIVE',
        avatar: `https://api.dicebear.com/9.x/avataaars/svg?seed=${b.seed}`,
      },
    });
    buyers.push(buyer);
  }

  // ── Brand & Categories ────────────────────────────────────────────────────
  console.log('  → Tạo brand & categories...');
  const brand = await prisma.brand.create({
    data: { logo: 'https://api.dicebear.com/9.x/shapes/svg?seed=default-brand' },
  });

  const catNames = ['Thời Trang', 'Giày Dép', 'Đồ Ăn & Bánh', 'Nội Thất & Decor', 'Điện Tử & Phụ Kiện'];
  const categories: any[] = [];
  for (const name of catNames) {
    const cat = await prisma.category.create({
      data: { translations: { create: { languageId: lang.id, name, description: name } } },
    });
    categories.push(cat);
  }

  // ── Products ──────────────────────────────────────────────────────────────
  console.log('  → Tạo sản phẩm...');
  const productsData = [
    // Thời trang (seller 0)
    { name: 'Váy Hoa Nhí Mùa Hè', desc: 'Váy hoa nhí dáng xòe, chất liệu voan mỏng nhẹ, thoáng mát', price: 250000, img: 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=600&q=80', sellerId: 0, catId: 0 },
    { name: 'Áo Sơ Mi Linen Nhẹ', desc: 'Áo sơ mi linen tự nhiên, form rộng thoải mái, phù hợp đi làm và đi chơi', price: 320000, img: 'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=600&q=80', sellerId: 0, catId: 0 },
    { name: 'Quần Culottes Kẻ Sọc', desc: 'Quần ống rộng kẻ sọc trendy, cạp cao tôn dáng', price: 280000, img: 'https://images.unsplash.com/photo-1624378441864-6eda7eac51cb?w=600&q=80', sellerId: 0, catId: 0 },
    // Giày (seller 1)
    { name: 'Giày Sneaker Trắng Basic', desc: 'Giày sneaker trắng cổ thấp, đế cao su chống trượt, phù hợp mọi outfit', price: 650000, img: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80', sellerId: 1, catId: 1 },
    { name: 'Giày Da Oxford Nam', desc: 'Giày da bò thật, đế da, form cổ điển lịch sự cho công sở', price: 1200000, img: 'https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=600&q=80', sellerId: 1, catId: 1 },
    { name: 'Dép Sandal Nữ Quai Chéo', desc: 'Sandal da mềm quai chéo tinh tế, đế êm, phù hợp đi biển và dạo phố', price: 380000, img: 'https://images.unsplash.com/photo-1603808033192-082d6919d3e1?w=600&q=80', sellerId: 1, catId: 1 },
    // Bánh (seller 2)
    { name: 'Bánh Croissant Bơ Pháp', desc: 'Croissant làm từ bơ Pháp nhập khẩu, vỏ giòn lớp trong mềm xốp', price: 45000, img: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&q=80', sellerId: 2, catId: 2 },
    { name: 'Cake Sinh Nhật Thiết Kế', desc: 'Bánh sinh nhật trang trí theo yêu cầu, đặt trước 2 ngày', price: 350000, img: 'https://images.unsplash.com/photo-1464349153735-7db50ed83c84?w=600&q=80', sellerId: 2, catId: 2 },
    { name: 'Set Macaron 12 Vị', desc: 'Set 12 bánh macaron đủ vị: dâu, matcha, vani, socola, chanh leo...', price: 180000, img: 'https://images.unsplash.com/photo-1569864358642-9d1684040f43?w=600&q=80', sellerId: 2, catId: 2 },
    // Decor (seller 3)
    { name: 'Đèn Ngủ Led Gỗ', desc: 'Đèn ngủ khung gỗ tự nhiên, ánh sáng vàng ấm, điều chỉnh độ sáng', price: 420000, img: 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&q=80', sellerId: 3, catId: 3 },
    { name: 'Chậu Cây Sen Đá Mini', desc: 'Set 5 chậu sen đá mini, tự tưới 2 tuần/lần, phù hợp bàn làm việc', price: 150000, img: 'https://images.unsplash.com/photo-1459411552884-841db9b3cc2a?w=600&q=80', sellerId: 3, catId: 3 },
    { name: 'Tranh Canvas Phong Cảnh', desc: 'Tranh canvas in hình phong cảnh thiên nhiên, khung gỗ sẵn treo tường', price: 290000, img: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b6a5?w=600&q=80', sellerId: 3, catId: 3 },
    // Tech (seller 4)
    { name: 'Chuột Gaming RGB', desc: 'Chuột gaming 7 nút lập trình, DPI 200-12000, đèn LED RGB 16.8M màu', price: 580000, img: 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&q=80', sellerId: 4, catId: 4 },
    { name: 'Tai Nghe Bluetooth ANC', desc: 'Tai nghe chống ồn chủ động, pin 30h, kết nối đa thiết bị, âm bass mạnh', price: 1500000, img: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&q=80', sellerId: 4, catId: 4 },
    { name: 'Bàn Phím Cơ TKL', desc: 'Bàn phím cơ 87 phím, switch Blue, backlight RGB, kết nối có dây', price: 890000, img: 'https://images.unsplash.com/photo-1618384887929-16ec33fab9ef?w=600&q=80', sellerId: 4, catId: 4 },
  ];

  const products: any[] = [];
  for (const [i, p] of productsData.entries()) {
    const seller = sellers[p.sellerId];
    const cat = categories[p.catId];
    const prod = await prisma.product.create({
      data: {
        basePrice: p.price,
        virtualPrice: Math.round(p.price * 1.2),
        sku: `SKU-${Date.now()}-${i}`,
        isPublic: true,
        moderationStatus: 'APPROVED',
        brandId: brand.id,
        createdById: seller.id,
        translations: { create: { languageId: lang.id, name: p.name, description: p.desc } },
        categories: { create: { categoryId: cat.id } },
        skus: {
          create: {
            value: 'Mặc định',
            price: p.price,
            stock: Math.floor(Math.random() * 50) + 10,
            images: JSON.stringify([p.img]),
            createdById: seller.id,
          },
        },
      },
    });
    products.push(prod);
  }

  // ── Seller Posts (Feed) ────────────────────────────────────────────────────
  console.log('  → Tạo bài đăng của sellers...');
  const postsData = [
    // Shop Thời Trang Lan
    { sellerId: 0, type: SellerPostType.NEW_PRODUCT, content: '🌸 Hàng mới về rồi nè! Váy hoa nhí mùa hè cực xinh, chất voan mỏng mát, mặc là yêu ngay! Còn 15 cái thôi nhé mọi người ơi 😍', images: ['https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=600&q=80'], productIdx: 0 },
    { sellerId: 0, type: SellerPostType.ANNOUNCEMENT, content: '🎉 Flash Sale cuối tuần! Tất cả váy đầm giảm 20% từ thứ 6 đến chủ nhật. Mua 2 tặng thêm 1 phụ kiện. Đừng bỏ lỡ nhé!', images: ['https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&q=80'], productIdx: null },
    { sellerId: 0, type: SellerPostType.STORY, content: '📦 Hậu trường đóng gói đơn hàng cuối tuần! Cảm ơn 50 khách đã tin tưởng ủng hộ shop tuần này. Mỗi đơn đều được gói cẩn thận, thêm thiệp nhỏ xinh ❤️', images: ['https://images.unsplash.com/photo-1607082348824-0a96f2a4b9da?w=600&q=80'], productIdx: null },
    // Shop Giày Da Hùng
    { sellerId: 1, type: SellerPostType.NEW_PRODUCT, content: '👟 Sneaker trắng basic vừa nhập về 100 đôi! Đây là mẫu bán chạy nhất shop, đi với outfit nào cũng đẹp. Còn size 36-42, mua ngay trước khi hết!', images: ['https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&q=80'], productIdx: 3 },
    { sellerId: 1, type: SellerPostType.STORY, content: '✨ Hôm nay shop hoàn thành 30 đôi giày da đặt theo yêu cầu! Mỗi đôi là một câu chuyện, được làm thủ công từ da bò thật, khâu tay từng đường chỉ. Cảm ơn khách đã tin tưởng 🙏', images: ['https://images.unsplash.com/photo-1614252235316-8c857d38b5f4?w=600&q=80'], productIdx: null },
    // Tiệm Bánh Mai Hương
    { sellerId: 2, type: SellerPostType.NEW_PRODUCT, content: '🥐 Sáng nay lò bánh ra 50 chiếc croissant bơ Pháp thơm ngào ngạt! Vỏ giòn rụm, trong mềm xốp. Đặt ngay còn kịp nhé, thường hết trước 9h sáng 😋', images: ['https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&q=80'], productIdx: 6 },
    { sellerId: 2, type: SellerPostType.ANNOUNCEMENT, content: '🎂 Nhận đặt bánh sinh nhật thiết kế cho tháng 10! Có thể làm theo chủ đề: Hoa lá, Minion, Galaxy, Vintage... Inbox shop để được tư vấn miễn phí nhé!', images: ['https://images.unsplash.com/photo-1464349153735-7db50ed83c84?w=600&q=80'], productIdx: 7 },
    // Decor Nhà Đẹp
    { sellerId: 3, type: SellerPostType.NEW_PRODUCT, content: '🌿 Góc làm việc xanh mướt với set chậu sen đá mini! 5 chậu đủ màu, siêu dễ chăm, 2 tuần tưới 1 lần. Đặt bàn làm việc vừa đẹp vừa thanh lọc không khí ✨', images: ['https://images.unsplash.com/photo-1459411552884-841db9b3cc2a?w=600&q=80'], productIdx: 10 },
    { sellerId: 3, type: SellerPostType.STORY, content: '🏠 Vừa hoàn thiện thiết kế decor cho 1 phòng khách theo phong cách Scandinavian. Toàn bộ sản phẩm đều có trong shop, liên hệ để được tư vấn combo tiết kiệm 20%!', images: ['https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600&q=80', 'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?w=600&q=80'], productIdx: null },
    // TechZone Bình
    { sellerId: 4, type: SellerPostType.NEW_PRODUCT, content: '🎮 Chuột gaming RGB mới về! DPI lên đến 12000, 7 nút lập trình, đèn LED 16.8 triệu màu. Anh em game thủ ghé shop xem ngay nha! Giá chỉ 580k 🔥', images: ['https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?w=600&q=80'], productIdx: 12 },
    { sellerId: 4, type: SellerPostType.ANNOUNCEMENT, content: '💻 SALE 11.11 sắp đến rồi! Shop đang chuẩn bị voucher giảm đến 30% cho tất cả phụ kiện gaming. Follow shop để nhận thông báo sớm nhất nhé!', images: ['https://images.unsplash.com/photo-1518770660439-4636190af475?w=800&q=80'], productIdx: null },
  ];

  for (const post of postsData) {
    await prisma.sellerPost.create({
      data: {
        sellerId: sellers[post.sellerId].id,
        type: post.type,
        content: post.content,
        images: post.images,
        productId: post.productIdx !== null ? products[post.productIdx].id : null,
      },
    });
  }

  // ── Follow relationships ───────────────────────────────────────────────────
  console.log('  → Tạo quan hệ follow...');
  // mainUser (bạn) follow 3 shop đầu
  for (let i = 0; i < 3; i++) {
    await prisma.sellerFollow.upsert({
      where: { followerId_sellerId: { followerId: mainUser.id, sellerId: sellers[i].id } },
      update: {},
      create: { followerId: mainUser.id, sellerId: sellers[i].id },
    });
  }
  // buyer1 follow shop 1, 3, 4
  const buyer1 = buyers[1];
  const buyer2 = buyers[2];
  for (const idx of [0, 2, 3]) {
    await prisma.sellerFollow.upsert({
      where: { followerId_sellerId: { followerId: buyer1.id, sellerId: sellers[idx].id } },
      update: {},
      create: { followerId: buyer1.id, sellerId: sellers[idx].id },
    });
  }
  // buyer2 follow tất cả
  for (const seller of sellers) {
    await prisma.sellerFollow.upsert({
      where: { followerId_sellerId: { followerId: buyer2.id, sellerId: seller.id } },
      update: {},
      create: { followerId: buyer2.id, sellerId: seller.id },
    });
  }

  // ── Wallets cho sellers ───────────────────────────────────────────────────
  console.log('  → Tạo ví cho sellers...');
  for (const seller of sellers) {
    await prisma.wallet.create({
      data: { userId: seller.id, balance: Math.floor(Math.random() * 5000000) + 500000 },
    });
  }

  // ── Addresses ─────────────────────────────────────────────────────────────
  console.log('  → Tạo địa chỉ giao hàng...');
  await prisma.userAddress.create({
    data: {
      userId: mainUser.id,
      fullName: 'Nguyễn Tấn Minh',
      phone: '0901234567',
      province: 'Hồ Chí Minh',
      district: 'Quận 1',
      ward: 'Phường Bến Nghé',
      detail: '123 Đường Lê Lợi',
      isDefault: true,
    },
  });

  console.log('\n✅ Seed hoàn tất!');
  console.log('───────────────────────────────────────────────');
  console.log('📋 Tài khoản đăng nhập:');
  console.log('  🔑 Admin  : admin@gmail.com        / Admin123!');
  console.log('  👤 Bạn    : minhnt2510@gmail.com   / Minh123!');
  console.log('  🏪 Seller1: shopthoisang@gmail.com / Seller123!');
  console.log('  🏪 Seller2: shopgiay@gmail.com     / Seller123!');
  console.log('  🏪 Seller3: shopbanh@gmail.com     / Seller123!');
  console.log('  🏪 Seller4: shopdecor@gmail.com    / Seller123!');
  console.log('  🏪 Seller5: shoptech@gmail.com     / Seller123!');
  console.log('  🛒 User1  : buyer1@gmail.com       / User123!');
  console.log('  🛒 User2  : buyer2@gmail.com       / User123!');
  console.log('───────────────────────────────────────────────');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
