import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { PermissionRepository } from '../../../shared/repositories/permission.repository.js';
import { PermissionCacheService } from '../../../shared/services/permission-cache.service.js';
import {
  CreatePermissionDto,
  UpdatePermissionDto,
} from './dto/permission.dto.js';

@Injectable()
export class PermissionService {
  constructor(
    private readonly permissionRepository: PermissionRepository,
    private readonly messageService: MessageService,
    private readonly permissionCache: PermissionCacheService,
  ) {}

  async create(dto: CreatePermissionDto, userId: number) {
    return this.permissionRepository.create(
      {
        name: dto.name,
        description: dto.description ?? '',
        path: dto.path,
        method: dto.method,
        createdBy: { connect: { id: userId } },
      },
      userId,
    );
  }

  async findAll() {
    return this.permissionRepository.findAll();
  }

  async update(id: number, dto: UpdatePermissionDto, userId: number) {
    const existing = await this.permissionRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('permissionNotFound'));
    }

    const permission = await this.permissionRepository.update(
      id,
      {
        name: dto.name,
        description: dto.description,
        path: dto.path,
        method: dto.method,
        updatedBy: { connect: { id: userId } },
      },
      userId,
    );

    this.permissionCache.invalidateAll();
    return permission;
  }

  async remove(id: number, userId: number) {
    const existing = await this.permissionRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('permissionNotFound'));
    }

    await this.permissionRepository.softDelete(id, userId);
    this.permissionCache.invalidateAll();
    return { message: this.messageService.t('deleteSuccess') };
  }
}
