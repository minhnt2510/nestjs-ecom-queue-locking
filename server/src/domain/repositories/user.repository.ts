import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';
import {
  lockAdminAccess,
  withAdminAccessMutation,
} from './admin-access-policy.js';

/** Thông tin shop đi kèm user (null với buyer/admin). */
const withShop = {
  shop: {
    select: {
      id: true,
      name: true,
      applicationStatus: true,
      applicationNote: true,
    },
  },
} satisfies Prisma.UserInclude;

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Trạng thái hiện tại để kiểm quyền mỗi request; không tải mật khẩu. */
  async findAuthStateById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, status: true, role: true },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email }, include: withShop });
  }

  async findAll() {
    return this.prisma.user.findMany({
      orderBy: { id: 'desc' },
      include: withShop,
    });
  }

  async findById(id: number) {
    return this.prisma.user.findUnique({ where: { id }, include: withShop });
  }

  async create(data: Prisma.UserCreateInput) {
    return this.prisma.user.create({ data, include: withShop });
  }

  async adminCreate(data: Prisma.UserCreateInput, requesterId: number) {
    return withAdminAccessMutation(this.prisma, requesterId, (tx) =>
      tx.user.create({ data, include: withShop }),
    );
  }

  async adminUpdate(
    id: number,
    data: Prisma.UserUpdateInput,
    requesterId: number,
  ) {
    return withAdminAccessMutation(this.prisma, requesterId, async (tx) => {
      const existing = await tx.user.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Không tìm thấy tài khoản.');
      const user = await tx.user.update({
        where: { id },
        data,
        include: withShop,
      });
      // Đổi sang SELLER thì cần hồ sơ shop để các chức năng của shop chạy được
      if (user.role === 'SELLER' && !user.shop) {
        await tx.shop.create({
          data: {
            sellerId: id,
            name: user.name,
            applicationStatus: 'APPROVED',
          },
        });
        return tx.user.findUniqueOrThrow({ where: { id }, include: withShop });
      }
      return user;
    });
  }

  /** Không còn xóa mềm user: "xóa" = khóa tài khoản. */
  async adminSoftDelete(id: number, requesterId: number) {
    return withAdminAccessMutation(this.prisma, requesterId, async (tx) => {
      const existing = await tx.user.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Không tìm thấy tài khoản.');
      await tx.refreshToken.deleteMany({ where: { userId: id } });
      return tx.user.update({ where: { id }, data: { status: 'BLOCKED' } });
    });
  }

  async updateGoogleId(userId: number, googleId: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { googleId },
    });
  }

  async updatePassword(userId: number, password: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { password },
    });
  }

  /** Người mua tự nâng cấp thành người bán: đổi vai trò và tạo hồ sơ shop đã duyệt. */
  async upgradeBuyerToSeller(userId: number) {
    return this.prisma.$transaction(
      async (tx) => {
        await lockAdminAccess(tx);
        const changed = await tx.user.updateMany({
          where: { id: userId, status: 'ACTIVE', role: 'BUYER' },
          data: { role: 'SELLER' },
        });
        if (changed.count !== 1)
          throw new ConflictException(
            'Chỉ tài khoản người mua đang hoạt động được nâng cấp thành người bán.',
          );
        const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
        await tx.shop.upsert({
          where: { sellerId: userId },
          create: {
            sellerId: userId,
            name: user.name,
            applicationStatus: 'APPROVED',
          },
          update: {},
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  /** Cập nhật hồ sơ; tên shop / địa chỉ / CCCD ghi vào bảng Shop (nếu là seller). */
  async updateProfile(
    userId: number,
    data: {
      name?: string;
      phone?: string;
      avatar?: string;
      shopName?: string;
      address?: string;
      citizenId?: string;
    },
  ) {
    const { shopName, address, citizenId, ...userData } = data;
    return this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: userData });
      if (
        shopName !== undefined ||
        address !== undefined ||
        citizenId !== undefined
      ) {
        await tx.shop.updateMany({
          where: { sellerId: userId },
          data: { name: shopName, pickupAddress: address, citizenId },
        });
      }
      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: withShop,
      });
    });
  }

  async update(id: number, data: Prisma.UserUpdateInput) {
    return this.prisma.user.update({ where: { id }, data });
  }
}
