import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../../shared/messages/index.js';
import { LanguageRepository } from '../../../shared/repositories/language.repository.js';
import { CreateLanguageDto, UpdateLanguageDto } from './dto/language.dto.js';

@Injectable()
export class LanguageService {
  constructor(
    private readonly languageRepository: LanguageRepository,
    private readonly messageService: MessageService,
  ) {}

  async create(dto: CreateLanguageDto, userId: number) {
    const existing = await this.languageRepository.findActiveByCode(dto.code);
    if (existing) {
      throw new ConflictException(this.messageService.t('languageCodeExists'));
    }

    return this.languageRepository.create({
      name: dto.name,
      code: dto.code,
      createdBy: { connect: { id: userId } },
    });
  }

  async findAll() {
    return this.languageRepository.findAll();
  }

  async update(id: number, dto: UpdateLanguageDto, userId: number) {
    const existing = await this.languageRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('languageNotFound'));
    }

    if (dto.code && dto.code !== existing.code) {
      const codeTaken = await this.languageRepository.findActiveByCode(
        dto.code,
      );
      if (codeTaken) {
        throw new ConflictException(
          this.messageService.t('languageCodeExists'),
        );
      }
    }

    return this.languageRepository.update(id, {
      name: dto.name,
      code: dto.code,
      updatedBy: { connect: { id: userId } },
    });
  }

  async remove(id: number, userId: number) {
    const existing = await this.languageRepository.findById(id);
    if (!existing) {
      throw new NotFoundException(this.messageService.t('languageNotFound'));
    }

    await this.languageRepository.softDelete(id, userId);
    return { message: this.messageService.t('deleteSuccess') };
  }
}
