import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../../../core/messages/messages.js';
import { BrandRepository } from '../../../../domain/repositories/brand.repository.js';
import { CreateBrandDto, UpdateBrandDto } from './dto/brand.dto.js';

@Injectable()
export class BrandService {
  constructor(
    private readonly brandRepository: BrandRepository,
    private readonly messageService: MessageService,
  ) {}

  async create(dto: CreateBrandDto, _userId: number) {
    return this.brandRepository.create(dto);
  }

  async findAll() {
    return this.brandRepository.findAll();
  }

  async findById(id: number) {
    const brand = await this.brandRepository.findById(id);
    if (!brand) {
      throw new NotFoundException(this.messageService.t('brandNotFound'));
    }
    return brand;
  }

  async update(id: number, dto: UpdateBrandDto, _userId: number) {
    await this.findById(id);
    return this.brandRepository.update(id, dto);
  }

  /** Chỉ xóa được thương hiệu chưa có sản phẩm. */
  async remove(id: number, _userId: number) {
    await this.findById(id);
    if (await this.brandRepository.inUse(id)) {
      throw new ConflictException(
        'Thương hiệu đang có sản phẩm, không thể xóa.',
      );
    }
    await this.brandRepository.delete(id);
    return { message: this.messageService.t('deleteSuccess') };
  }
}
