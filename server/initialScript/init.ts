import 'dotenv/config';
import bcrypt from 'bcrypt';
import {
  SELLER_PERMISSIONS,
  USER_PERMISSIONS,
} from '../src/shared/constants/role.constants.js';
import { PrismaService } from '../src/shared/services/prisma.service.js';

const prisma = new PrismaService();

const defaultPermissions = [
  {
    name: 'role:read',
    description: 'Xem danh sách role',
    path: '/roles',
    method: 'GET',
  },
  {
    name: 'role:create',
    description: 'Tạo role',
    path: '/roles',
    method: 'POST',
  },
  {
    name: 'role:update',
    description: 'Cập nhật role',
    path: '/roles/:id',
    method: 'PATCH',
  },
  {
    name: 'role:delete',
    description: 'Xóa role',
    path: '/roles/:id',
    method: 'DELETE',
  },
  {
    name: 'role:assign',
    description: 'Gán permission cho role',
    path: '/roles/:id/permissions',
    method: 'POST',
  },
  {
    name: 'permission:read',
    description: 'Xem danh sách permission',
    path: '/permissions',
    method: 'GET',
  },
  {
    name: 'permission:create',
    description: 'Tạo permission',
    path: '/permissions',
    method: 'POST',
  },
  {
    name: 'permission:update',
    description: 'Cập nhật permission',
    path: '/permissions/:id',
    method: 'PATCH',
  },
  {
    name: 'permission:delete',
    description: 'Xóa permission',
    path: '/permissions/:id',
    method: 'DELETE',
  },
  {
    name: 'language:create',
    description: 'Tạo ngôn ngữ',
    path: '/languages',
    method: 'POST',
  },
  {
    name: 'language:update',
    description: 'Cập nhật ngôn ngữ',
    path: '/languages/:id',
    method: 'PATCH',
  },
  {
    name: 'language:delete',
    description: 'Xóa ngôn ngữ',
    path: '/languages/:id',
    method: 'DELETE',
  },
  {
    name: 'user:read',
    description: 'Xem danh sách user',
    path: '/users',
    method: 'GET',
  },
  {
    name: 'user:create',
    description: 'Tạo user',
    path: '/users',
    method: 'POST',
  },
  {
    name: 'user:update',
    description: 'Cập nhật user',
    path: '/users/:id',
    method: 'PATCH',
  },
  {
    name: 'user:delete',
    description: 'Xóa user',
    path: '/users/:id',
    method: 'DELETE',
  },
  {
    name: 'brand:read',
    description: 'Xem danh sách thương hiệu',
    path: '/brands',
    method: 'GET',
  },
  {
    name: 'brand:create',
    description: 'Tạo thương hiệu',
    path: '/brands',
    method: 'POST',
  },
  {
    name: 'brand:update',
    description: 'Cập nhật thương hiệu',
    path: '/brands/:id',
    method: 'PATCH',
  },
  {
    name: 'brand:delete',
    description: 'Xóa thương hiệu',
    path: '/brands/:id',
    method: 'DELETE',
  },
  {
    name: 'category:read',
    description: 'Xem danh sách danh mục',
    path: '/categories',
    method: 'GET',
  },
  {
    name: 'category:create',
    description: 'Tạo danh mục',
    path: '/categories',
    method: 'POST',
  },
  {
    name: 'category:update',
    description: 'Cập nhật danh mục',
    path: '/categories/:id',
    method: 'PATCH',
  },
  {
    name: 'category:delete',
    description: 'Xóa danh mục',
    path: '/categories/:id',
    method: 'DELETE',
  },
  {
    name: 'product:read',
    description: 'Xem sản phẩm',
    path: '/manage/products',
    method: 'GET',
  },
  {
    name: 'product:create',
    description: 'Tạo sản phẩm',
    path: '/manage/products',
    method: 'POST',
  },
  {
    name: 'product:update',
    description: 'Cập nhật sản phẩm',
    path: '/manage/products/:id',
    method: 'PATCH',
  },
  {
    name: 'product:delete',
    description: 'Xóa sản phẩm',
    path: '/manage/products/:id',
    method: 'DELETE',
  },
  {
    name: 'cart:read',
    description: 'Xem giỏ hàng',
    path: '/cart',
    method: 'GET',
  },
  {
    name: 'cart:create',
    description: 'Thêm sản phẩm vào giỏ hàng',
    path: '/cart',
    method: 'POST',
  },
  {
    name: 'cart:update',
    description: 'Cập nhật giỏ hàng',
    path: '/cart/:id',
    method: 'PATCH',
  },
  {
    name: 'cart:delete',
    description: 'Xóa sản phẩm khỏi giỏ hàng',
    path: '/cart/:id',
    method: 'DELETE',
  },
  {
    name: 'order:read',
    description: 'Xem đơn hàng',
    path: '/orders',
    method: 'GET',
  },
  {
    name: 'order:create',
    description: 'Tạo đơn hàng',
    path: '/orders',
    method: 'POST',
  },
  {
    name: 'order:cancel',
    description: 'Hủy đơn hàng',
    path: '/orders/:id/cancel',
    method: 'POST',
  },
  {
    name: 'order:updateStatus',
    description: 'Cập nhật trạng thái đơn hàng',
    path: '/orders/:id/status',
    method: 'PATCH',
  },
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
    name: 'review:reply',
    description: 'Trả lời đánh giá',
    path: '/manage/reviews/:id/reply',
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
  {
    name: 'promotion:read',
    description: 'Xem khuyến mãi',
    path: '/manage/promotions',
    method: 'GET',
  },
  {
    name: 'promotion:create',
    description: 'Tạo khuyến mãi',
    path: '/manage/promotions',
    method: 'POST',
  },
  {
    name: 'promotion:update',
    description: 'Cập nhật khuyến mãi',
    path: '/manage/promotions/:id',
    method: 'PATCH',
  },
  {
    name: 'promotion:delete',
    description: 'Xóa khuyến mãi',
    path: '/manage/promotions/:id',
    method: 'DELETE',
  },
  {
    name: 'finance:read',
    description: 'Xem ví tiền và lịch sử giao dịch',
    path: '/finance/summary',
    method: 'GET',
  },
  {
    name: 'finance:withdraw',
    description: 'Tạo lệnh rút tiền',
    path: '/finance/withdrawals',
    method: 'POST',
  },
  {
    name: 'finance:manage',
    description: 'Duyệt lệnh rút tiền',
    path: '/manage/withdrawals/:id/status',
    method: 'PATCH',
  },
  {
    name: 'analytics:read',
    description: 'Xem báo cáo hiệu suất',
    path: '/manage/analytics/overview',
    method: 'GET',
  },
  {
    name: 'order:manage',
    description: 'Quản lý đơn hàng (seller/admin)',
    path: '/orders/manage',
    method: 'GET',
  },
  {
    name: 'product:moderate',
    description: 'Kiểm duyệt sản phẩm (admin)',
    path: '/manage/products/:id/moderate',
    method: 'PATCH',
  },
  {
    name: 'subAccount:read',
    description: 'Xem danh sách tài khoản phụ',
    path: '/seller/sub-accounts',
    method: 'GET',
  },
  {
    name: 'subAccount:create',
    description: 'Tạo tài khoản phụ',
    path: '/seller/sub-accounts',
    method: 'POST',
  },
  {
    name: 'subAccount:update',
    description: 'Cập nhật tài khoản phụ',
    path: '/seller/sub-accounts/:id',
    method: 'PATCH',
  },
  {
    name: 'subAccount:delete',
    description: 'Xóa tài khoản phụ',
    path: '/seller/sub-accounts/:id',
    method: 'DELETE',
  },
  {
    name: 'notification:read',
    description: 'Xem thông báo',
    path: '/notifications',
    method: 'GET',
  },
  {
    name: 'address:read',
    description: 'Xem sổ địa chỉ',
    path: '/addresses',
    method: 'GET',
  },
  {
    name: 'address:create',
    description: 'Thêm địa chỉ',
    path: '/addresses',
    method: 'POST',
  },
  {
    name: 'address:update',
    description: 'Cập nhật địa chỉ',
    path: '/addresses/:id',
    method: 'PATCH',
  },
  {
    name: 'address:delete',
    description: 'Xóa địa chỉ',
    path: '/addresses/:id',
    method: 'DELETE',
  },
];

async function main() {
  const roles = await prisma.role.count();
  if (roles === 0) {
    await prisma.role.createMany({
      data: [
        { name: 'ADMIN', description: 'Administrator' },
        { name: 'SELLER', description: 'Seller' },
        { name: 'USER', description: 'Regular user' },
      ],
    });
    console.log('Roles created successfully');
  } else {
    console.log('Roles already exist, skipping');
  }

  await prisma.permission.createMany({
    data: defaultPermissions,
    skipDuplicates: true,
  });
  console.log('Permissions ensured');

  const adminRole = await prisma.role.findFirst({ where: { name: 'ADMIN' } });
  if (adminRole) {
    const allPermissions = await prisma.permission.findMany({
      where: { deletedAt: null },
    });
    await prisma.role.update({
      where: { id: adminRole.id },
      data: {
        permissionIds: [
          ...new Set([
            ...adminRole.permissionIds,
            ...allPermissions.map((p) => p.id),
          ]),
        ],
      },
    });
    console.log('All permissions assigned to ADMIN role');
  }

  const sellerRole = await prisma.role.findFirst({ where: { name: 'SELLER' } });
  if (sellerRole) {
    const sellerPermissions = await prisma.permission.findMany({
      where: { name: { in: [...SELLER_PERMISSIONS] }, deletedAt: null },
    });
    await prisma.role.update({
      where: { id: sellerRole.id },
      data: {
        permissionIds: [
          ...new Set([
            ...sellerRole.permissionIds,
            ...sellerPermissions.map((p) => p.id),
          ]),
        ],
      },
    });
    console.log('Seller permissions assigned to SELLER role');
  }

  const userRole = await prisma.role.findFirst({ where: { name: 'USER' } });
  if (userRole) {
    const userPermissions = await prisma.permission.findMany({
      where: { name: { in: [...USER_PERMISSIONS] }, deletedAt: null },
    });
    await prisma.role.update({
      where: { id: userRole.id },
      data: {
        permissionIds: [
          ...new Set([
            ...userRole.permissionIds,
            ...userPermissions.map((p) => p.id),
          ]),
        ],
      },
    });
    console.log('User permissions assigned to USER role');
  }

  const userCount = await prisma.user.count();
  if (userCount === 0 && adminRole) {
    const userRole = await prisma.role.findFirst({ where: { name: 'USER' } });
    const hash = await bcrypt.hash('123456', 10);
    await prisma.user.createMany({
      data: [
        {
          email: 'admin@test.com',
          password: hash,
          name: 'Admin',
          phoneNumber: '0900000001',
          roleId: adminRole.id,
        },
        {
          email: 'minh@test.com',
          password: hash,
          name: 'Minh',
          phoneNumber: '0900000002',
          roleId: userRole?.id ?? adminRole.id,
        },
      ],
      skipDuplicates: true,
    });
    console.log(
      'Default users created (admin@test.com / minh@test.com — 123456)',
    );
  }

  // Tài khoản seller demo — idempotent, chạy lại seed vẫn giữ nguyên
  const sellerRoleForUser = sellerRole ?? adminRole;
  if (sellerRoleForUser) {
    const seller = await prisma.user.findFirst({
      where: { email: 'seller@test.com' },
    });
    if (!seller) {
      const hash = await bcrypt.hash('123456', 10);
      await prisma.user.create({
        data: {
          email: 'seller@test.com',
          password: hash,
          name: 'Seller Demo',
          phoneNumber: '0900000003',
          roleId: sellerRoleForUser.id,
          shopName: 'Cửa hàng demo',
          address: 'Hà Nội',
        },
      });
      console.log('Seller account created (seller@test.com — 123456)');
    } else {
      await prisma.user.update({
        where: { id: seller.id },
        data: { shopName: seller.shopName ?? 'Cửa hàng demo' },
      });
      console.log('Seller account exists, shopName ensured');
    }
  }

  // Khởi tạo Language vi và en
  const languageCount = await prisma.language.count();
  if (languageCount === 0) {
    await prisma.language.createMany({
      data: [
        { code: 'vi', name: 'Tiếng Việt' },
        { code: 'en', name: 'English' },
      ],
      skipDuplicates: true,
    });
    console.log('Languages created successfully (vi, en)');
  } else {
    // Đảm bảo có cả vi và en
    const langs = await prisma.language.findMany({ select: { code: true } });
    const codes = langs.map((l) => l.code);
    if (!codes.includes('vi'))
      await prisma.language.create({
        data: { code: 'vi', name: 'Tiếng Việt' },
      });
    if (!codes.includes('en'))
      await prisma.language.create({ data: { code: 'en', name: 'English' } });
    console.log('Languages ensured (vi, en)');
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
