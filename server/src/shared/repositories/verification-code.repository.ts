import { Injectable } from '@nestjs/common';
import {
  Prisma,
  VerificationCodeType,
} from '../../../generated/prisma/client.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class VerificationCodeRepository extends BaseRepository {
  async create(data: Prisma.VerificationCodeCreateInput) {
    return this.prisma.verificationCode.create({ data });
  }

  async findValid(email: string, code: string, type: VerificationCodeType) {
    return this.prisma.verificationCode.findFirst({
      where: {
        email,
        code,
        type,
        expiresAt: { gt: new Date() },
      },
    });
  }

  async deleteByEmailAndType(email: string, type: VerificationCodeType) {
    await this.prisma.verificationCode.deleteMany({
      where: { email, type },
    });
  }
}
