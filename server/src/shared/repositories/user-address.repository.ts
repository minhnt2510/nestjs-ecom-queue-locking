import { Injectable } from '@nestjs/common';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class UserAddressRepository extends BaseRepository {

  count(args: import('../../../generated/prisma/client.js').Prisma.UserAddressCountArgs) {
    return this.prisma.userAddress.count(args);
  }

  findByUserId(userId: number) {
    return this.prisma.userAddress.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  findById(id: number, userId: number) {
    return this.prisma.userAddress.findFirst({
      where: { id, userId },
    });
  }

  async create(userId: number, data: {
    fullName: string;
    phone: string;
    province: string;
    provinceCode?: string | null;
    district: string;
    ward: string;
    detail: string;
    isDefault?: boolean;
  }) {
    if (data.isDefault) {
      await this.prisma.userAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return this.prisma.userAddress.create({
      data: { userId, ...data },
    });
  }

  async update(id: number, userId: number, data: {
    fullName?: string;
    phone?: string;
    province?: string;
    provinceCode?: string | null;
    district?: string;
    ward?: string;
    detail?: string;
    isDefault?: boolean;
  }) {
    if (data.isDefault) {
      await this.prisma.userAddress.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }
    return this.prisma.userAddress.update({
      where: { id },
      data,
    });
  }

  delete(id: number) {
    return this.prisma.userAddress.delete({ where: { id } });
  }
}
