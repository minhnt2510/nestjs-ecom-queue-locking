import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';
import { PERMISSIONS } from '../constants/role.constants.js';
import { withAdminAccessMutation } from './admin-access-policy.js';

@Injectable()
export class PermissionRepository extends BaseRepository {
  async findAll() {
    return this.prisma.permission.findMany({
      where: { deletedAt: null },
      orderBy: { id: 'asc' },
    });
  }

  async findById(id: number) {
    return this.prisma.permission.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findNamesByRoleId(roleId: number): Promise<string[]> {
    const rows = await this.prisma.permissionsRole.findMany({
      where: {
        roleId,
        role: { isActive: true, deletedAt: null },
        permission: { deletedAt: null },
      },
      select: { permission: { select: { name: true } } },
    });
    return rows.map((row) => row.permission.name);
  }

  async create(data: Prisma.PermissionCreateInput, requesterId: number) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.permission.create,
      (tx) => tx.permission.create({ data }),
    );
  }

  async update(
    id: number,
    data: Prisma.PermissionUpdateInput,
    requesterId: number,
  ) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.permission.update,
      (tx) => tx.permission.update({ where: { id, deletedAt: null }, data }),
    );
  }

  async softDelete(id: number, requesterId: number) {
    return withAdminAccessMutation(
      this.prisma,
      requesterId,
      PERMISSIONS.permission.delete,
      (tx) =>
        tx.permission.update({
          where: { id },
          data: { deletedAt: new Date(), updatedById: requesterId },
        }),
    );
  }
}
