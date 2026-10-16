import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PERMISSIONS, ROLES } from '../constants/role.constants.js';
import type { PrismaService } from '../services/prisma.service.js';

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
        select: {
          role: {
            select: {
              permissions: {
                where: {
                  permission: { name: requiredPermission, deletedAt: null },
                },
                select: { permissionId: true },
              },
            },
          },
        },
      });
      if (!actor?.role.permissions.length) {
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
        select: {
          permissions: {
            where: { permission: { deletedAt: null } },
            select: { permission: { select: { name: true } } },
          },
        },
      });
      const canRecover = adminRoles.some((role) => {
        const names = new Set(
          role.permissions.map((entry) => entry.permission.name),
        );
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
