import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageService } from '../../../core/messages/messages.js';
import { CategoryRepository } from '../../../domain/repositories/category.repository.js';
import { CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto.js';

@Injectable()
export class CategoryService {
  constructor(
    private readonly categoryRepository: CategoryRepository,
    private readonly messageService: MessageService,
  ) {}

  async create(dto: CreateCategoryDto, _userId: number) {
    if (dto.parentId !== undefined) await this.findParent(dto.parentId);
    return this.categoryRepository.create({
      name: dto.name,
      parent: dto.parentId ? { connect: { id: dto.parentId } } : undefined,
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

  async update(id: number, dto: UpdateCategoryDto, _userId: number) {
    await this.findById(id);
    if (dto.parentId === id) {
      throw new NotFoundException(
        this.messageService.t('categoryParentNotFound'),
      );
    }
    if (dto.parentId != null) await this.findParent(dto.parentId);
    return this.categoryRepository.update(id, {
      name: dto.name,
      parent:
        dto.parentId === null
          ? { disconnect: true }
          : dto.parentId !== undefined
            ? { connect: { id: dto.parentId } }
            : undefined,
    });
  }

  /** Chỉ xóa được danh mục không có danh mục con và chưa gắn sản phẩm nào. */
  async remove(id: number, _userId: number) {
    await this.findById(id);
    if (await this.categoryRepository.inUse(id)) {
      throw new ConflictException(
        'Danh mục đang có danh mục con hoặc sản phẩm, không thể xóa.',
      );
    }
    await this.categoryRepository.delete(id);
    return { message: this.messageService.t('deleteSuccess') };
  }

  private async findParent(parentId: number) {
    if (!(await this.categoryRepository.findById(parentId))) {
      throw new NotFoundException(
        this.messageService.t('categoryParentNotFound'),
      );
    }
  }
}
