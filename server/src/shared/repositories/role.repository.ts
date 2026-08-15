import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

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

  async create(data: Prisma.RoleCreateInput) {
    return this.prisma.role.create({ data });
  }

  async update(id: number, data: Prisma.RoleUpdateInput) {
    return this.prisma.role.update({ where: { id }, data });
  }

  async softDelete(id: number) {
    return this.prisma.role.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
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

  async assignPermissions(roleId: number, permissionIds: number[]) {
    await this.prisma.permissionsRole.createMany({
      data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
      skipDuplicates: true,
    });
  }

  async removePermission(roleId: number, permissionId: number) {
    await this.prisma.permissionsRole.deleteMany({
      where: { roleId, permissionId },
    });
  }
}
