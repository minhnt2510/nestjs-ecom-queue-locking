import { Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '../../../../../generated/prisma/client.js';
import { MessageService } from '../../../../shared/messages/index.js';
import { RoleRepository } from '../../../../shared/repositories/role.repository.js';

@Injectable()
export class RolesService {
  constructor(
    private readonly roleRepository: RoleRepository,
    private readonly messageService: MessageService,
  ) {}

  async getClientRole(): Promise<Role> {
    const role = await this.roleRepository.findByName('USER');

    if (!role || !role.isActive) {
      throw new NotFoundException(this.messageService.t('roleNotFound'));
    }

    return role;
  }
}
