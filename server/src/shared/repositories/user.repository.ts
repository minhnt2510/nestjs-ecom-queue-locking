import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class UserRepository extends BaseRepository {
  async findByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: { role: true },
    });
  }

  async findAll() {
    return this.prisma.user.findMany({
      where: { deletedAt: null },
      orderBy: { id: 'desc' },
      include: { role: { select: { id: true, name: true } } },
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

  async updateRole(userId: number, roleId: number) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { role: { connect: { id: roleId } } },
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
    data: {
      name?: string;
      phoneNumber?: string;
      avatar?: string;
      gender?: string;
      dateOfBirth?: Date;
      shopName?: string;
      address?: string;
      citizenId?: string;
    },
  ) {
    return this.prisma.user.update({
      where: { id: userId },
      data,
    });
  }

  async update(id: number, data: Prisma.UserUpdateInput) {
    return this.prisma.user.update({ where: { id }, data });
  }

  async softDelete(id: number) {
    return this.prisma.user.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
  }
}
