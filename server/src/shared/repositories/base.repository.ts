import { Injectable } from '@nestjs/common';
import { PrismaService } from '../services/prisma.service.js';

@Injectable()
export abstract class BaseRepository {
  constructor(protected readonly prisma: PrismaService) {}
}
