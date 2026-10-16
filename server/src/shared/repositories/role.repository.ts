import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';
import { PERMISSIONS } from '../constants/role.constants.js';
import { withAdminAccessMutation } from './admin-access-policy.js';
import { NotFoundException } from '@nestjs/common';

@Injectable()
export class RoleRepository extends BaseRepository {
  async findAll() {
    return this.prisma.role.findMany({
      where: { deletedAt: null },
      orderBy: { id: 'asc' },
    });
  }

  async findById(id: number) {
    return this.prisma.role.findFirst({
      where: { id, deletedAt: null },
      include: {
        permissions: { select: { permission: true } },
      },
    });
  }

  async findByName(name: string) {
    return this.prisma.role.findFirst({
      where: { name, deletedAt: null },
    });
  }

  async create(data: Prisma.RoleCreateInput, requesterId: number) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.role.create,
      (tx) => tx.role.create({ data }),
    );
  }

  async update(id: number, data: Prisma.RoleUpdateInput, requesterId: number) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.role.update,
      (tx) => tx.role.update({ where: { id, deletedAt: null }, data }),
    );
  }

  async softDelete(id: number, requesterId: number) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.role.delete,
      (tx) =>
        tx.role.update({
          where: { id },
          data: { deletedAt: new Date(), updatedById: requesterId },
        }),
    );
  }

  async assignPermissionsByName(roleId: number, names: string[]) {
    const permissions = await this.prisma.permission.findMany({
      where: { name: { in: names }, deletedAt: null },
    });
    await this.prisma.permissionsRole.createMany({
      data: permissions.map((permission) => ({
        roleId,
        permissionId: permission.id,
      })),
      skipDuplicates: true,
    });
  }

  async assignPermissions(
    roleId: number,
    permissionIds: number[],
    requesterId: number,
  ) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.role.assign,
      async (tx) => {
        const role = await tx.role.findFirst({
          where: { id: roleId, deletedAt: null },
        });
        const count = await tx.permission.count({
          where: { id: { in: permissionIds }, deletedAt: null },
        });
        if (!role || count !== new Set(permissionIds).size)
          throw new NotFoundException('Vai trò hoặc quyền không còn tồn tại.');
        return tx.permissionsRole.createMany({
          data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
          skipDuplicates: true,
        });
      },
    );
  }

  async removePermission(
    roleId: number,
    permissionId: number,
    requesterId: number,
  ) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.role.assign,
      (tx) =>
        tx.permissionsRole.deleteMany({
          where: { roleId, permissionId },
        }),
    );
  }
}
