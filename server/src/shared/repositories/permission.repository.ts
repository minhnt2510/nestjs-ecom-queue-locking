import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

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
      where: { roleId },
      select: { permission: { select: { name: true } } },
    });
    return rows.map((row) => row.permission.name);
  }

  async create(data: Prisma.PermissionCreateInput) {
    return this.prisma.permission.create({ data });
  }

  async update(id: number, data: Prisma.PermissionUpdateInput) {
    return this.prisma.permission.update({ where: { id }, data });
  }

  async softDelete(id: number) {
    return this.prisma.permission.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
