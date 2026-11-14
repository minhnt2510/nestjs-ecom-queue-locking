import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { BrandRepository } from '../../../shared/repositories/brand.repository.js';
import { BrandTranslationRepository } from '../../../shared/repositories/brand-translation.repository.js';
import { LanguageRepository } from '../../../shared/repositories/language.repository.js';
import {
  CreateBrandDto,
  UpdateBrandDto,
  UpsertBrandTranslationDto,
} from './dto/brand.dto.js';

@Injectable()
export class BrandService {
  constructor(
    private readonly brandRepository: BrandRepository,
    private readonly brandTranslationRepository: BrandTranslationRepository,
    private readonly languageRepository: LanguageRepository,
    private readonly messageService: MessageService,
  ) {}

  async create(dto: CreateBrandDto, userId: number) {
    return this.brandRepository.create({
      logo: dto.logo,
      createdBy: { connect: { id: userId } },
    });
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

  async update(id: number, dto: UpdateBrandDto, userId: number) {
    const existing = await this.brandRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('brandNotFound'));
    }

    return this.brandRepository.update(id, {
      logo: dto.logo,
      updatedBy: { connect: { id: userId } },
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.brandRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('brandNotFound'));
    }

    await this.brandRepository.softDelete(id, userId);
    return { message: this.messageService.t('deleteSuccess') };
  }

  async getTranslations(brandId: number) {
    await this.findById(brandId);
    return this.brandTranslationRepository.findByBrand(brandId);
  }

  async upsertTranslation(
    brandId: number,
    languageId: number,
    dto: UpsertBrandTranslationDto,
  ) {
    await this.findById(brandId);

    const language = await this.languageRepository.findById(languageId);
    if (!language) {
      throw new NotFoundException(this.messageService.t('languageNotFound'));
    }

    return this.brandTranslationRepository.upsert(brandId, languageId, {
      name: dto.name,
      description: dto.description,
    });
  }
}
