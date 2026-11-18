import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import type { PrismaService } from '../../core/prisma/prisma.service.js';

export async function lockAdminAccess(tx: Prisma.TransactionClient) {
  await tx.$queryRaw`SELECT true AS locked FROM pg_advisory_xact_lock(21401, 1)`;
}

/** Thao tác tài khoản của Admin: người làm phải là Admin đang hoạt động, và sau khi làm sàn vẫn còn ít nhất một Admin hoạt động. */
export async function withAdminAccessMutation<T>(
  prisma: PrismaService,
  requesterId: number,
  mutate: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await lockAdminAccess(tx);
      const actor = await tx.user.count({
        where: { id: requesterId, status: 'ACTIVE', role: 'ADMIN' },
      });
      if (!actor) {
        throw new ForbiddenException(
          'Chỉ quản trị viên đang hoạt động mới được thực hiện thao tác này.',
        );
      }
      const result = await mutate(tx);
      const admins = await tx.user.count({
        where: { status: 'ACTIVE', role: 'ADMIN' },
      });
      if (!admins) {
        throw new ConflictException(
          'Phải giữ ít nhất một quản trị viên đang hoạt động. Thao tác chưa được lưu.',
        );
      }
      return result;
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
  );
}
