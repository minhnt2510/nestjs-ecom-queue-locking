import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRepository } from '../../shared/repositories/user.repository.js';
import { HashingService } from '../auth/services/hashing.service.js';
import { CreateSubAccountDto, UpdateSubAccountDto } from './dto/sub-account.dto.js';
import { MessageService } from '../../shared/messages/index.js';
import { PrismaService } from '../../shared/services/prisma.service.js';

@Injectable()
export class SubAccountService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly hashingService: HashingService,
    private readonly messageService: MessageService,
    private readonly prisma: PrismaService,
  ) {}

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
    if (!account) throw new NotFoundException(this.messageService.t('userNotFound'));
    return account;
  }

  async create(sellerId: number, dto: CreateSubAccountDto) {
    const existing = await this.userRepository.findByEmail(dto.email);
    if (existing) {
      throw new ConflictException(this.messageService.t('emailExists'));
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
    await this.findOne(id, sellerId); // Verify ownership

    const data: any = { ...dto };
    if (dto.password) {
      data.password = await this.hashingService.hash(dto.password);
    }
    if (dto.roleId) {
      data.role = { connect: { id: dto.roleId } };
      delete data.roleId;
    }

    return this.prisma.user.update({
      where: { id },
      data,
      include: { role: { select: { id: true, name: true } } },
    });
  }

  async remove(id: number, sellerId: number) {
    await this.findOne(id, sellerId); // Verify ownership
    await this.userRepository.softDelete(id);
    return { success: true };
  }
}
