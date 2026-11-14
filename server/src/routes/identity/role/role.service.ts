import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { PermissionRepository } from '../../../shared/repositories/permission.repository.js';
import { RoleRepository } from '../../../shared/repositories/role.repository.js';
import { PermissionCacheService } from '../../../shared/services/permission-cache.service.js';
import {
  AssignPermissionsDto,
  CreateRoleDto,
  UpdateRoleDto,
} from './dto/role.dto.js';

@Injectable()
export class RoleService {
  constructor(
    private readonly roleRepository: RoleRepository,
    private readonly permissionRepository: PermissionRepository,
    private readonly messageService: MessageService,
    private readonly permissionCache: PermissionCacheService,
  ) {}

  async create(dto: CreateRoleDto, userId: number) {
    const existing = await this.roleRepository.findByName(dto.name);
    if (existing) {
      throw new ConflictException(this.messageService.t('roleNameExists'));
    }

    return this.roleRepository.create(
      {
        name: dto.name,
        description: dto.description ?? '',
        createdBy: { connect: { id: userId } },
      },
      userId,
    );
  }

  async findAll() {
    return this.roleRepository.findAll();
  }

  async findById(id: number) {
    const role = await this.roleRepository.findById(id);
    if (!role) {
      throw new NotFoundException(this.messageService.t('roleNotFound'));
    }

    return {
      ...role,
      permissions: role.permissions.map((p) => p.permission),
    };
  }

  async update(id: number, dto: UpdateRoleDto, userId: number) {
    const existing = await this.roleRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('roleNotFound'));
    }

    if (dto.name && dto.name !== existing.name) {
      const nameTaken = await this.roleRepository.findByName(dto.name);
      if (nameTaken) {
        throw new ConflictException(this.messageService.t('roleNameExists'));
      }
    }

    const role = await this.roleRepository.update(
      id,
      {
        name: dto.name,
        description: dto.description,
        isActive: dto.isActive,
        updatedBy: { connect: { id: userId } },
      },
      userId,
    );

    this.permissionCache.invalidateRole(id);
    return role;
  }

  async remove(id: number, userId: number) {
    const existing = await this.roleRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('roleNotFound'));
    }

    await this.roleRepository.softDelete(id, userId);
    this.permissionCache.invalidateRole(id);
    return { message: this.messageService.t('deleteSuccess') };
  }

  async assignPermissions(
    id: number,
    dto: AssignPermissionsDto,
    userId: number,
  ) {
    const role = await this.roleRepository.findById(id);
    if (!role) {
      throw new NotFoundException(this.messageService.t('roleNotFound'));
    }

    for (const permissionId of dto.permissionIds) {
      const permission = await this.permissionRepository.findById(permissionId);
      if (!permission) {
        throw new NotFoundException(
          this.messageService.t('permissionNotFound'),
        );
      }
    }

    await this.roleRepository.assignPermissions(id, dto.permissionIds, userId);
    this.permissionCache.invalidateRole(id);
    return { message: this.messageService.t('assignSuccess') };
  }

  async removePermission(id: number, permissionId: number, userId: number) {
    await this.roleRepository.removePermission(id, permissionId, userId);
    this.permissionCache.invalidateRole(id);
    return { message: this.messageService.t('deleteSuccess') };
  }
}
