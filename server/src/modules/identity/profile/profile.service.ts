import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../../core/messages/messages.js';
import { UserRepository } from '../../../domain/repositories/user.repository.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { ShopSettingsDto, UpdateProfileDto } from './dto/profile.dto.js';

@Injectable()
export class ProfileService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly prisma: PrismaService,
    private readonly messageService: MessageService,
  ) {}

  private async mustGet(userId: number) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }
    return user;
  }

  private toProfile(user: Awaited<ReturnType<ProfileService['mustGet']>>) {
    const { password: _password, ...rest } = user;
    return { ...rest, shopName: user.shop?.name ?? null };
  }

  async getProfile(userId: number) {
    return this.toProfile(await this.mustGet(userId));
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    await this.mustGet(userId);
    return this.toProfile(await this.userRepository.updateProfile(userId, dto));
  }

  private async shopInfo(userId: number) {
    const shop = await this.prisma.shop.findUnique({
      where: { sellerId: userId },
      select: { name: true, pickupAddress: true, citizenId: true },
    });
    return {
      id: userId,
      shopName: shop?.name ?? null,
      address: shop?.pickupAddress ?? null,
      citizenId: shop?.citizenId ?? null,
    };
  }

  async getShopSettings(userId: number) {
    await this.mustGet(userId);
    return this.shopInfo(userId);
  }

  async updateShopSettings(userId: number, dto: ShopSettingsDto) {
    await this.mustGet(userId);
    await this.userRepository.updateProfile(userId, dto);
    return this.shopInfo(userId);
  }
}
