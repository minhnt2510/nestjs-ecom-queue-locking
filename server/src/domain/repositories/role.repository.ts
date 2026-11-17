import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PERMISSIONS } from '../../common/constants/role.constants.js';
import { withAdminAccessMutation } from './admin-access-policy.js';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../core/prisma/prisma.service.js';

/** Gán thêm quyền cho vai trò (bỏ trùng) bằng một câu UPDATE. Trả về { count } như createMany. */
export async function addRolePermissions(
  db: Pick<Prisma.TransactionClient, '$executeRaw'>,
  roleId: number,
  permissionIds: number[],
) {
  if (!permissionIds.length) return { count: 0 };
  const count = await db.$executeRaw`
    UPDATE "Role"
       SET "permissionIds" = ARRAY(SELECT DISTINCT unnest("permissionIds" || ${permissionIds}::int[]) ORDER BY 1)
     WHERE "id" = ${roleId}`;
  return { count };
}

@Injectable()
export class RoleRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.role.findMany({
      where: { deletedAt: null },
      omit: { permissionIds: true },
      orderBy: { id: 'asc' },
    });
  }

  /** Vai trò kèm danh sách quyền (lưu ở Role.permissionIds). */
  async findById(id: number) {
    const role = await this.prisma.role.findFirst({
      where: { id, deletedAt: null },
    });
    if (!role) return null;
    const permissions = await this.prisma.permission.findMany({
      where: { id: { in: role.permissionIds } },
      orderBy: { id: 'asc' },
    });
    const { permissionIds: _ids, ...rest } = role;
    void _ids;
    return { ...rest, permissions };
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
    await addRolePermissions(
      this.prisma,
      roleId,
      permissions.map((p) => p.id),
    );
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
        return addRolePermissions(tx, roleId, permissionIds);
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
        tx.$executeRaw`UPDATE "Role" SET "permissionIds" = array_remove("permissionIds", ${permissionId}::int) WHERE "id" = ${roleId}`,
    );
  }
}
