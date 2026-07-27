import { PrismaService } from '../services/prisma.service.js';

export abstract class BaseRepository {
  constructor(protected readonly prisma: PrismaService) {}
}
