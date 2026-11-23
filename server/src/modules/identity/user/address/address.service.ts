import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../../../core/messages/messages.js';
import { UserAddressRepository } from '../../../../domain/repositories/user-address.repository.js';
import { ShippingService } from '../../../../domain/shipping/shipping.service.js';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto.js';

@Injectable()
export class AddressService {
  constructor(
    private readonly addressRepository: UserAddressRepository,
    private readonly messageService: MessageService,
    private readonly shipping: ShippingService,
  ) {}

  /** GĐ3: có mã tỉnh thì kiểm hợp lệ và chuẩn hóa tên tỉnh theo danh mục. */
  private normalizeProvince<
    T extends { province?: string; provinceCode?: string | null },
  >(dto: T): T {
    if (!dto.provinceCode) return dto;
    const code = this.shipping.assertProvince(dto.provinceCode);
    const area = this.shipping.areas().find((a) => a.code === code)!;
    return { ...dto, provinceCode: code, province: area.name };
  }

  async findAll(userId: number) {
    return this.addressRepository.findByUserId(userId);
  }

  async create(userId: number, dto: CreateAddressDto) {
    const count = await this.addressRepository.countByUser(userId);
    if (count >= 10) {
      throw new BadRequestException(
        this.messageService.t('addressLimitReached'),
      );
    }
    // Nếu là địa chỉ đầu tiên thì luôn đặt làm mặc định
    const isDefault = count === 0 ? true : dto.isDefault;
    return this.addressRepository.create(userId, {
      ...this.normalizeProvince(dto),
      isDefault,
    });
  }

  async update(id: number, userId: number, dto: UpdateAddressDto) {
    const existing = await this.addressRepository.findById(id, userId);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('addressNotFound'));
    }
    return this.addressRepository.update(
      id,
      userId,
      this.normalizeProvince(dto),
    );
  }

  async remove(id: number, userId: number) {
    const existing = await this.addressRepository.findById(id, userId);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('addressNotFound'));
    }
    await this.addressRepository.delete(id, userId);
    return { success: true };
  }
}
