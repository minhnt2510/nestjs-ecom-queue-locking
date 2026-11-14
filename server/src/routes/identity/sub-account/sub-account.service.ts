import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ROLES } from '../../../shared/constants/role.constants.js';
import { MessageService } from '../../../shared/messages/index.js';
import { UserRepository } from '../../../shared/repositories/user.repository.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { HashingService } from '../auth/services/hashing.service.js';
import {
  CreateSubAccountDto,
  UpdateSubAccountDto,
} from './dto/sub-account.dto.js';

@Injectable()
export class SubAccountService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hashingService: HashingService,
    private readonly messageService: MessageService,
    private readonly prisma: PrismaService,
  ) {}

  /** Chỉ chủ shop (seller đăng nhập trực tiếp, không phải sub-account) mới được quản lý tài khoản phụ. */
  assertMainSeller(user: AuthUser) {
    if (user.roleName !== ROLES.SELLER || user.sub !== user.shopId) {
      throw new ForbiddenException(
        this.messageService.t('onlyMainSellerCanManageSubAccounts'),
      );
    }
  }

  async findAll(sellerId: number) {
    return this.prisma.user.findMany({
      where: { parentSellerId: sellerId, deletedAt: null },
      include: { role: { select: { id: true, name: true } } },
      orderBy: { id: 'desc' },
    });
  }

  async findOne(id: number, sellerId: number) {
    const account = await this.prisma.user.findFirst({
      where: { id, parentSellerId: sellerId, deletedAt: null },
      include: { role: { select: { id: true, name: true } } },
    });
    if (!account) {
      throw new NotFoundException(this.messageService.t('subAccountNotFound'));
    }
    return account;
  }

  async create(sellerId: number, dto: CreateSubAccountDto) {
    const existing = await this.userRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException(this.messageService.t('emailExists'));
    }

    // Validate roleId phải là role SELLER
    const role = await this.prisma.role.findFirst({
      where: { id: dto.roleId, name: ROLES.SELLER, deletedAt: null },
    });
    if (!role) {
      throw new BadRequestException(
        this.messageService.t('subAccountRoleInvalid'),
      );
    }

    const hashedPassword = await this.hashingService.hash(dto.password);
    return this.prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        password: hashedPassword,
        phoneNumber: dto.phoneNumber,
        parentSeller: { connect: { id: sellerId } },
        role: { connect: { id: dto.roleId } },
      },
      include: { role: { select: { id: true, name: true } } },
    });
  }

  async update(id: number, sellerId: number, dto: UpdateSubAccountDto) {
    await this.findOne(id, sellerId);

    const { roleId, password, ...rest } = dto;
    const updateData: Record<string, unknown> = { ...rest };

    if (password) {
      updateData.password = await this.hashingService.hash(password);
    }
    if (roleId !== undefined) {
      // Validate roleId phải là role SELLER
      const role = await this.prisma.role.findFirst({
        where: { id: roleId, name: ROLES.SELLER, deletedAt: null },
      });
      if (!role) {
        throw new BadRequestException(
          this.messageService.t('subAccountRoleInvalid'),
        );
      }
      updateData.roleId = roleId;
    }

    return this.prisma.user.update({
      where: { id },
      data: updateData,
      include: { role: { select: { id: true, name: true } } },
    });
  }

  async remove(id: number, sellerId: number) {
    await this.findOne(id, sellerId);
    await this.userRepository.softDelete(id);
    return { success: true };
  }
}
