import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class RefreshTokenRepository extends BaseRepository {
  async create(data: Prisma.RefreshTokenCreateInput) {
    return this.prisma.refreshToken.create({ data });
  }

  async findByToken(token: string) {
    return this.prisma.refreshToken.findUnique({ where: { token } });
  }

  async deleteByToken(token: string) {
    return this.prisma.refreshToken.delete({ where: { token } });
  }

  async deleteManyByToken(token: string) {
    return this.prisma.refreshToken.deleteMany({ where: { token } });
  }

  async deleteManyByUserId(userId: number) {
    return this.prisma.refreshToken.deleteMany({ where: { userId } });
  }
}
