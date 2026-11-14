import { Injectable, NotFoundException } from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { CategoryRepository } from '../../../shared/repositories/category.repository.js';
import { CategoryTranslationRepository } from '../../../shared/repositories/category-translation.repository.js';
import { LanguageRepository } from '../../../shared/repositories/language.repository.js';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
  UpsertCategoryTranslationDto,
} from './dto/category.dto.js';

@Injectable()
export class CategoryService {
  constructor(
    private readonly categoryRepository: CategoryRepository,
    private readonly categoryTranslationRepository: CategoryTranslationRepository,
    private readonly languageRepository: LanguageRepository,
    private readonly messageService: MessageService,
  ) {}

  async create(dto: CreateCategoryDto, userId: number) {
    if (dto.parentCategoryId !== undefined) {
      await this.findParent(dto.parentCategoryId);
    }

    return this.categoryRepository.create({
      parentCategory: dto.parentCategoryId
        ? { connect: { id: dto.parentCategoryId } }
        : undefined,
      createdBy: { connect: { id: userId } },
    });
  }

  async findAll() {
    return this.categoryRepository.findAll();
  }

  async findById(id: number) {
    const category = await this.categoryRepository.findById(id);
    if (!category) {
      throw new NotFoundException(this.messageService.t('categoryNotFound'));
    }
    return category;
  }

  async update(id: number, dto: UpdateCategoryDto, userId: number) {
    const existing = await this.categoryRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('categoryNotFound'));
    }

    if (dto.parentCategoryId === id) {
      throw new NotFoundException(
        this.messageService.t('categoryParentNotFound'),
      );
    }

    if (dto.parentCategoryId !== undefined && dto.parentCategoryId !== null) {
      await this.findParent(dto.parentCategoryId);
    }

    return this.categoryRepository.update(id, {
      parentCategory:
        dto.parentCategoryId === null
          ? { disconnect: true }
          : dto.parentCategoryId !== undefined
            ? { connect: { id: dto.parentCategoryId } }
            : undefined,
      updatedBy: { connect: { id: userId } },
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.categoryRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('categoryNotFound'));
    }

    await this.categoryRepository.softDelete(id, userId);
    return { message: this.messageService.t('deleteSuccess') };
  }

  async getTranslations(categoryId: number) {
    await this.findById(categoryId);
    return this.categoryTranslationRepository.findByCategory(categoryId);
  }

  async upsertTranslation(
    categoryId: number,
    languageId: number,
    dto: UpsertCategoryTranslationDto,
  ) {
    await this.findById(categoryId);

    const language = await this.languageRepository.findById(languageId);
    if (!language) {
      throw new NotFoundException(this.messageService.t('languageNotFound'));
    }

    return this.categoryTranslationRepository.upsert(categoryId, languageId, {
      name: dto.name,
      description: dto.description,
    });
  }

  private async findParent(parentCategoryId: number) {
    const parent = await this.categoryRepository.findById(parentCategoryId);
    if (!parent) {
      throw new NotFoundException(
        this.messageService.t('categoryParentNotFound'),
      );
    }
  }
}
