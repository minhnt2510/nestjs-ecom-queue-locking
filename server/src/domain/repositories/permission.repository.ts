import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PERMISSIONS } from '../../common/constants/role.constants.js';
import { withAdminAccessMutation } from './admin-access-policy.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class PermissionRepository {
  constructor(private readonly prisma: PrismaService) {}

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
    const role = await this.prisma.role.findFirst({
      where: { id: roleId, isActive: true, deletedAt: null },
      select: { permissionIds: true },
    });
    if (!role?.permissionIds.length) return [];
    const rows = await this.prisma.permission.findMany({
      where: { id: { in: role.permissionIds }, deletedAt: null },
      select: { name: true },
    });
    return rows.map((row) => row.name);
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
