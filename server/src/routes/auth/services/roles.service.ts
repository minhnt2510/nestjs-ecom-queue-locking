import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';

@Injectable()
export class RolesService {
  constructor(private readonly prismaService: PrismaService) {}

  async getClientRoleId(): Promise<number> {
    const role = await this.prismaService.role.findFirst({
      where: { name: 'USER' },
    });

    if (!role) {
      throw new NotFoundException('Default role "USER" not found');
    }

    return role.id;
  }
}
