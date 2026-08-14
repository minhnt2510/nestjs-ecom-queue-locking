import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class DeviceRepository extends BaseRepository {
  async findByToken(token: string) {
    return this.prisma.device.findUnique({ where: { token } });
  }

  async upsertByToken(token: string, data: Omit<Prisma.DeviceCreateInput, 'token'>) {
    return this.prisma.device.upsert({
      where: { token },
      create: { ...data, token },
      update: {
        ip: data.ip,
        userAgent: data.userAgent,
        lastActiveAt: new Date(),
      },
    });
  }

  async updateLastActiveAt(token: string) {
    return this.prisma.device.update({
      where: { token },
      data: { lastActiveAt: new Date() },
    });
  }
}
