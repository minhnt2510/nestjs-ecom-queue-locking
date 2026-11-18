import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '../../../../generated/prisma/client.js';
import { MessageService } from '../../../core/messages/messages.js';
import { UserRepository } from '../../../domain/repositories/user.repository.js';
import { HashingService } from '../auth/services/hashing.service.js';
import { CreateUserDto, UpdateUserDto } from './dto/user.dto.js';

type UserWithShop = User & { shop?: { name: string } | null };

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hashingService: HashingService,
    private readonly messageService: MessageService,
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
    if (await this.userRepository.findByEmail(dto.email)) {
      throw new ConflictException(this.messageService.t('emailExists'));
    }
    const user = await this.userRepository.adminCreate(
      {
        email: dto.email,
        password: await this.hashingService.hash(dto.password),
        name: dto.name,
        phone: dto.phone,
        status: dto.status,
        role: dto.role,
        // Admin tạo seller: hồ sơ shop coi như đã duyệt
        shop:
          dto.role === 'SELLER'
            ? { create: { name: dto.name, applicationStatus: 'APPROVED' } }
            : undefined,
      },
      userId,
    );
    return this.toResponse(user);
  }

  async update(id: number, dto: UpdateUserDto, userId: number) {
    const existing = await this.userRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }
    if (dto.email && dto.email !== existing.email) {
      if (await this.userRepository.findByEmail(dto.email)) {
        throw new ConflictException(this.messageService.t('emailExists'));
      }
    }
    const user = await this.userRepository.adminUpdate(
      id,
      {
        email: dto.email,
        name: dto.name,
        phone: dto.phone,
        avatar: dto.avatar,
        status: dto.status,
        role: dto.role,
      },
      userId,
    );
    return this.toResponse(user);
  }

  async remove(id: number, userId: number) {
    if (id === userId) {
      throw new BadRequestException(this.messageService.t('cannotDeleteSelf'));
    }
    if (!(await this.userRepository.findById(id))) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }
    await this.userRepository.adminSoftDelete(id, userId);
    return { message: this.messageService.t('deleteSuccess') };
  }

  async toggleBlock(id: number, block: boolean, requesterId: number) {
    if (id === requesterId) {
      throw new BadRequestException(this.messageService.t('cannotBlockSelf'));
    }
    if (!(await this.userRepository.findById(id))) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }
    const updated = await this.userRepository.adminUpdate(
      id,
      { status: block ? 'BLOCKED' : 'ACTIVE' },
      requesterId,
    );
    return this.toResponse(updated);
  }

  private toResponse(user: UserWithShop) {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      shopName: user.shop?.name ?? null,
      avatar: user.avatar,
      status: user.status,
      role: user.role,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }
}
