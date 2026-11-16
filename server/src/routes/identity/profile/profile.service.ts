import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { UserRepository } from '../../../shared/repositories/user.repository.js';
import { ShopSettingsDto, UpdateProfileDto } from './dto/profile.dto.js';

@Injectable()
export class ProfileService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly messageService: MessageService,
  ) {}

  async getProfile(userId: number) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }

    return { ...user, twoFactorEnabled: Boolean(user.totpSecret) };
  }

  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const user = await this.userRepository.findById(userId);
    if (!user) {
      throw new NotFoundException(this.messageService.t('userNotFound'));
    }

    const updated = await this.userRepository.updateProfile(userId, dto);
    return { ...updated, twoFactorEnabled: Boolean(updated.totpSecret) };
  }

  async getShopSettings(userId: number) {
    const user = await this.userRepository.findById(userId);
    if (!user)
      throw new NotFoundException(this.messageService.t('userNotFound'));
    return {
      id: user.id,
      shopName: user.shopName ?? null,
      address: user.address ?? null,
      citizenId: user.citizenId ?? null,
    };
  }

  async updateShopSettings(userId: number, dto: ShopSettingsDto) {
    const user = await this.userRepository.findById(userId);
    if (!user)
      throw new NotFoundException(this.messageService.t('userNotFound'));
    const updated = await this.userRepository.updateProfile(userId, dto);
    return {
      id: updated.id,
      shopName: updated.shopName ?? null,
      address: updated.address ?? null,
      citizenId: updated.citizenId ?? null,
    };
  }
}
