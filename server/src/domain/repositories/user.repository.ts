import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { addRolePermissions } from './role.repository.js';
import {
  PERMISSIONS,
  ROLES,
  SELLER_PERMISSIONS,
} from '../../common/constants/role.constants.js';
import {
  lockAdminAccess,
  withAdminAccessMutation,
} from './admin-access-policy.js';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class UserRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Minimal current identity for HTTP authorization; never load credentials here. */
  async findAuthStateById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
        roleId: true,
        parentSellerId: true,
        role: {
          select: { name: true, isActive: true, deletedAt: true },
        },
      },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: { role: true },
    });
  }

  async findAll() {
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: { id: 'desc' },
      include: { role: { select: { id: true, name: true } } },
    });
  }

  async findById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
  }

  async create(data: Prisma.UserCreateInput) {
    return this.prisma.user.create({ data });
  }

  async adminCreate(data: Prisma.UserCreateInput, requesterId: number) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.user.create,
      async (tx) => {
        const role = await tx.role.findFirst({
          where: { id: data.role.connect?.id, deletedAt: null, isActive: true },
        });
        if (!role)
          throw new ConflictException('Vai trò không tồn tại hoặc đã bị khóa.');
        const user = await tx.user.create({ data, include: { role: true } });
        await this.ensureSellerPermissions(tx, role.id, role.name);
        return user;
      },
    );
  }

  async adminUpdate(
    id: number,
    data: Prisma.UserUpdateInput,
    requesterId: number,
  ) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.user.update,
      async (tx) => {
        const existing = await tx.user.findFirst({
          where: { id, deletedAt: null },
        });
        if (!existing) throw new NotFoundException('Không tìm thấy tài khoản.');
        const targetRoleId = data.role?.connect?.id;
        if (targetRoleId !== undefined) {
          const role = await tx.role.findFirst({
            where: { id: targetRoleId, deletedAt: null, isActive: true },
          });
          if (!role)
            throw new ConflictException(
              'Vai trò không tồn tại hoặc đã bị khóa.',
            );
          if (role.name === ROLES.ADMIN && existing.parentSellerId !== null) {
            throw new ConflictException(
              'Không thể gán vai trò quản trị sàn cho tài khoản phụ của shop.',
            );
          }
          await this.ensureSellerPermissions(tx, role.id, role.name);
        }
        return tx.user.update({ where: { id }, data, include: { role: true } });
      },
    );
  }

  async adminSoftDelete(id: number, requesterId: number) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.user.delete,
      async (tx) => {
        const existing = await tx.user.findFirst({
          where: { id, deletedAt: null },
        });
        if (!existing) throw new NotFoundException('Không tìm thấy tài khoản.');
        return tx.user.update({
          where: { id },
          data: { deletedAt: new Date(), updatedById: requesterId },
        });
      },
    );
  }

  private async ensureSellerPermissions(
    tx: Prisma.TransactionClient,
    roleId: number,
    name: string,
  ) {
    if (name !== ROLES.SELLER) return;
    const permissions = await tx.permission.findMany({
      where: { name: { in: [...SELLER_PERMISSIONS] }, deletedAt: null },
      select: { id: true },
    });
    await addRolePermissions(
      tx,
      roleId,
      permissions.map((p) => p.id),
    );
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

  async upgradeBuyerToSeller(userId: number, roleId: number) {
    return this.prisma.$transaction(
      async (tx) => {
        await lockAdminAccess(tx);
        const role = await tx.role.findFirst({
          where: {
            id: roleId,
            name: ROLES.SELLER,
            isActive: true,
            deletedAt: null,
          },
        });
        if (!role)
          throw new ConflictException('Vai trò người bán không khả dụng.');
        const changed = await tx.user.updateMany({
          where: {
            id: userId,
            status: 'ACTIVE',
            deletedAt: null,
            parentSellerId: null,
            role: { name: ROLES.USER, isActive: true, deletedAt: null },
          },
          data: { roleId },
        });
        if (changed.count !== 1)
          throw new ConflictException(
            'Chỉ tài khoản người mua đang hoạt động được nâng cấp thành người bán.',
          );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
    );
  }

  async updateTotpSecret(userId: number, totpSecret: string | null) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { totpSecret },
    });
  }

  async updateProfile(
    userId: number,
    data: {
      name?: string;
      phoneNumber?: string;
      avatar?: string;
      gender?: string;
      dateOfBirth?: Date;
      shopName?: string;
      address?: string;
      citizenId?: string;
    },
  ) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
    });
  }

  async update(id: number, data: Prisma.UserUpdateInput) {
    return this.prisma.user.update({ where: { id }, data });
  }

  async softDelete(id: number) {
    return this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
