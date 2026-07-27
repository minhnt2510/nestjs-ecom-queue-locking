import { Injectable } from '@nestjs/common';
import { BaseRepository } from './base.repository.js';

@Injectable()
export class RoleRepository extends BaseRepository {
  async findByName(name: string) {
    return this.prisma.role.findFirst({ where: { name } });
  }
}
