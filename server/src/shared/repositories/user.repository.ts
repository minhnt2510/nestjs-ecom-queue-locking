import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class UserRepository extends BaseRepository {
  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });
  }

  async findById(id: number) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
  }

  async create(data: Prisma.UserCreateInput) {
    return this.prisma.user.create({ data });
  }

  async updateGoogleId(userId: number, googleId: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { googleId },
    });
  }

  async updatePassword(userId: number, password: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { password },
    });
  }

  async updateTotpSecret(userId: number, totpSecret: string | null) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { totpSecret },
    });
  }

  async updateProfile(
    userId: number,
    data: { name?: string; phoneNumber?: string; avatar?: string },
  ) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
    });
  }
}
