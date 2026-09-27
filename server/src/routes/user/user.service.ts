import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '../../../generated/prisma/client.js';
import {
  ROLES,
  SELLER_PERMISSIONS,
} from '../../shared/constants/role.constants.js';

type UserWithRole = User & { role?: { id: number; name: string } | null };
import { MessageService } from '../../shared/messages/index.js';
import { RoleRepository } from '../../shared/repositories/role.repository.js';
import { UserRepository } from '../../shared/repositories/user.repository.js';
import { PermissionCacheService } from '../../shared/services/permission-cache.service.js';
import { HashingService } from '../auth/services/hashing.service.js';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto.js';

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly roleRepository: RoleRepository,
    private readonly hashingService: HashingService,
    private readonly messageService: MessageService,
    private readonly permissionCache: PermissionCacheService,
  ) {}

  async findAll() {
    const users = await this.userRepository.findAll();
    return users.map((user) => this.toResponse(user));
  }

  async findById(id: number) {
    const user = await this.userRepository.findById(id);
    if (!user) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }

    return this.toResponse(user);
  }

  async create(dto: CreateUserDto, userId: number) {
    const existing = await this.userRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException(this.messageService.t('emailExists'));
    }

    const role = await this.roleRepository.findById(dto.roleId);
    if (!role) {
      throw new NotFoundException(this.messageService.t('roleNotFound'));
    }

    const hashedPassword = await this.hashingService.hash(dto.password);
    const user = await this.userRepository.create({
      email: dto.email,
      password: hashedPassword,
      name: dto.name,
      phoneNumber: dto.phoneNumber,
      status: dto.status,
      role: { connect: { id: dto.roleId } },
      createdBy: { connect: { id: userId } },
    });

    if (role.name === ROLES.SELLER) {
      await this.roleRepository.assignPermissionsByName(user.roleId, [
        ...SELLER_PERMISSIONS,
      ]);
      this.permissionCache.invalidateRole(user.roleId);
    }

    return this.toResponse(user);
  }

  async update(id: number, dto: UpdateUserDto, userId: number) {
    const existing = await this.userRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }

    if (dto.email && dto.email !== existing.email) {
      const emailTaken = await this.userRepository.findByEmail(dto.email);
      if (emailTaken) {
        throw new ConflictException(this.messageService.t('emailExists'));
      }
    }

    if (dto.roleId) {
      const role = await this.roleRepository.findById(dto.roleId);
      if (!role) {
        throw new NotFoundException(this.messageService.t('roleNotFound'));
      }

      if (role.name === ROLES.SELLER) {
        await this.roleRepository.assignPermissionsByName(dto.roleId, [
          ...SELLER_PERMISSIONS,
        ]);
        this.permissionCache.invalidateRole(dto.roleId);
      }
    }

    const user = await this.userRepository.update(id, {
      email: dto.email,
      name: dto.name,
      phoneNumber: dto.phoneNumber,
      avatar: dto.avatar,
      status: dto.status,
      role: dto.roleId ? { connect: { id: dto.roleId } } : undefined,
      updatedBy: { connect: { id: userId } },
    });

    return this.toResponse(user);
  }

  async remove(id: number, userId: number) {
    if (id === userId) {
      throw new BadRequestException(this.messageService.t('cannotDeleteSelf'));
    }

    const existing = await this.userRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }

    await this.userRepository.softDelete(id);
    return { message: this.messageService.t('deleteSuccess') };
  }

  async toggleBlock(id: number, block: boolean, requesterId: number) {
    if (id === requesterId) {
      throw new BadRequestException(this.messageService.t('cannotBlockSelf'));
    }
    const existing = await this.userRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }
    const updated = await this.userRepository.update(id, {
      status: block ? 'BLOCKED' : 'ACTIVE',
    });
    return this.toResponse(updated);
  }

  private toResponse(user: UserWithRole) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phoneNumber: user.phoneNumber,
      shopName: user.shopName,
      avatar: user.avatar,
      status: user.status,
      roleId: user.roleId,
      role: user.role ?? null,
      createdById: user.createdById,
      updatedById: user.updatedById,
      deletedAt: user.deletedAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
