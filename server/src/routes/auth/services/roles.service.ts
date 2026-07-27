import { Injectable, NotFoundException } from '@nestjs/common';
import { RoleRepository } from '../../../shared/repositories/role.repository.js';

@Injectable()
export class RolesService {
  constructor(private readonly roleRepository: RoleRepository) {}

  async getClientRoleId(): Promise<number> {
    const role = await this.roleRepository.findByName('USER');

    if (!role) {
      throw new NotFoundException('Default role "USER" not found');
    }

    return role.id;
  }
}
