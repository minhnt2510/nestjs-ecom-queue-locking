import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../core/prisma/prisma.service.js';

@Injectable()
export class RefreshTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: Prisma.RefreshTokenCreateInput) {
    return this.prisma.refreshToken.create({ data });
  }

  async findByToken(token: string) {
    return this.prisma.refreshToken.findUnique({ where: { token } });
  }

  async deleteByToken(token: string) {
    return this.prisma.refreshToken.delete({ where: { token } });
  }

  /** Dùng refresh token đúng một lần: xóa nếu còn hạn, trả số dòng đã xóa (0 = không hợp lệ hoặc đã bị dùng). */
  async consume(token: string) {
    const { count } = await this.prisma.refreshToken.deleteMany({
      where: { token, expiresAt: { gt: new Date() } },
    });
    return count;
  }

  async deleteManyByToken(token: string) {
    return this.prisma.refreshToken.deleteMany({ where: { token } });
  }

  async deleteManyByUserId(userId: number) {
    return this.prisma.refreshToken.deleteMany({ where: { userId } });
  }
}
