import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PERMISSIONS, ROLES } from '../../common/constants/role.constants.js';
import type { PrismaService } from '../../core/prisma/prisma.service.js';

// Minimum capabilities needed to restore accounts, roles and permission mappings.
// Names, not permission IDs: old data can contain more than one row per name.
const RECOVERY_PERMISSIONS = [
  PERMISSIONS.user.read,
  PERMISSIONS.user.update,
  PERMISSIONS.role.read,
  PERMISSIONS.role.update,
  PERMISSIONS.role.assign,
  PERMISSIONS.permission.read,
  PERMISSIONS.permission.update,
];

export async function lockAdminAccess(tx: Prisma.TransactionClient) {
  await tx.$queryRaw`SELECT true AS locked FROM pg_advisory_xact_lock(21401, 1)`;
}

export async function withAdminAccessMutation<T>(
  prisma: PrismaService,
  requesterId: number,
  requiredPermission: string,
  mutate: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      // All Admin identity/role/permission writes share this transaction lock.
      // Read committed ensures the next writer sees the previous commit.
      await lockAdminAccess(tx);
      const actor = await tx.user.findFirst({
        where: {
          id: requesterId,
          status: 'ACTIVE',
          deletedAt: null,
          parentSellerId: null,
          role: { name: ROLES.ADMIN, isActive: true, deletedAt: null },
        },
        select: { role: { select: { permissionIds: true } } },
      });
      const granted = actor
        ? await tx.permission.count({
            where: {
              id: { in: actor.role.permissionIds },
              name: requiredPermission,
              deletedAt: null,
            },
          })
        : 0;
      if (!granted) {
        throw new ForbiddenException(
          'Chỉ quản trị viên có quyền hiện hành mới được thực hiện thao tác này.',
        );
      }

      const result = await mutate(tx);
      const adminRoles = await tx.role.findMany({
        where: {
          name: ROLES.ADMIN,
          isActive: true,
          deletedAt: null,
          users: {
            some: { status: 'ACTIVE', deletedAt: null, parentSellerId: null },
          },
        },
        select: { permissionIds: true },
      });
      const live = await tx.permission.findMany({
        where: {
          id: { in: [...new Set(adminRoles.flatMap((r) => r.permissionIds))] },
          deletedAt: null,
        },
        select: { id: true, name: true },
      });
      const nameById = new Map(live.map((p) => [p.id, p.name]));
      const canRecover = adminRoles.some((role) => {
        const names = new Set(role.permissionIds.map((id) => nameById.get(id)));
        return RECOVERY_PERMISSIONS.every((name) => names.has(name));
      });
      if (!canRecover) {
        // Throwing here rolls back the entire mutation, including side effects.
        throw new ConflictException(
          'Phải giữ ít nhất một quản trị viên hoạt động có đủ quyền quản lý tài khoản, vai trò và phân quyền. Thao tác chưa được lưu.',
        );
      }
      return result;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}
