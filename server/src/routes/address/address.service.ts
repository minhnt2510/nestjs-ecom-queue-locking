import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../shared/messages/index.js';
import { UserAddressRepository } from '../../shared/repositories/user-address.repository.js';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto.js';

@Injectable()
export class AddressService {
  constructor(
    private readonly addressRepository: UserAddressRepository,
    private readonly messageService: MessageService,
  ) {}

  async findAll(userId: number) {
    return this.addressRepository.findByUserId(userId);
  }

  async create(userId: number, dto: CreateAddressDto) {
    const count = await this.addressRepository.count({ where: { userId } });
    if (count >= 10) {
      throw new BadRequestException(this.messageService.t('addressLimitReached'));
    }
    // Nếu là địa chỉ đầu tiên thì luôn đặt làm mặc định
    const isDefault = count === 0 ? true : dto.isDefault;
    return this.addressRepository.create(userId, { ...dto, isDefault });
  }

  async update(id: number, userId: number, dto: UpdateAddressDto) {
    const existing = await this.addressRepository.findById(id, userId);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('addressNotFound'));
    }
    return this.addressRepository.update(id, userId, dto);
  }

  async remove(id: number, userId: number) {
    const existing = await this.addressRepository.findById(id, userId);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('addressNotFound'));
    }
    await this.addressRepository.delete(id);
    return { success: true };
  }
}
