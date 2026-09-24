import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../services/prisma.service.js';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class AiGenerationLogRepository extends BaseRepository {
  constructor(protected readonly prisma: PrismaService) {
    super(prisma);
  }

  async create(data: {
    userId: number;
    type: string;
    input: Prisma.InputJsonValue;
    output: Prisma.InputJsonValue;
    model: string;
    tokensUsed?: number | null;
  }) {
    return this.prisma.aiGenerationLog.create({ data });
  }

  async findByUser(userId: number, type?: string, limit = 20) {
    return this.prisma.aiGenerationLog.findMany({
      where: {
        userId,
        ...(type ? { type } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async countByUser(userId: number) {
    return this.prisma.aiGenerationLog.count({
      where: { userId },
    });
  }
}
