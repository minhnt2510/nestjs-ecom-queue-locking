import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import {
  CreateAdminCategoryAttributeDto,
  UpdateAdminCategoryAttributeDto,
} from './dto/admin-category-attribute.dto.js';

@Injectable()
export class AdminCategoryAttributeService {
  constructor(private readonly prisma: PrismaService) {}

  private async category(tx: Prisma.TransactionClient, categoryId: number) {
    if (
      !(await tx.category.findFirst({
        where: { id: categoryId, deletedAt: null },
        select: { id: true },
      }))
    ) {
      throw new NotFoundException('Danh mục không tồn tại hoặc đã bị xóa.');
    }
  }

  private validate(type: string, options: string[], unit: string | null) {
    if (
      new Set(options.map((s) => s.toLocaleLowerCase('vi'))).size !==
      options.length
    ) {
      throw new BadRequestException('Các lựa chọn không được trùng nhau.');
    }
    if (type === 'SELECT' ? options.length === 0 : options.length !== 0) {
      throw new BadRequestException(
        'Chỉ kiểu Lựa chọn có danh sách giá trị, và phải có ít nhất một lựa chọn.',
      );
    }
    if (type !== 'NUMBER' && unit)
      throw new BadRequestException('Đơn vị chỉ dùng cho thuộc tính dạng Số.');
  }

  private async write<T>(
    fn: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2002')
          throw new ConflictException(
            'Mã thuộc tính đã tồn tại, kể cả thuộc tính đã ẩn. Hãy chọn mã khác.',
          );
        if (e.code === 'P2034')
          throw new ConflictException(
            'Dữ liệu vừa thay đổi. Hãy tải lại trước khi lưu.',
          );
      }
      throw e;
    }
  }

  async list(categoryId: number) {
    await this.category(this.prisma, categoryId);
    const rows = await this.prisma.categoryAttribute.findMany({
      where: { categoryId, deletedAt: null },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      include: { _count: { select: { values: true } } },
    });
    return rows.map(({ _count, ...row }) => ({
      ...row,
      options: Array.isArray(row.options) ? row.options.map(String) : [],
      updatedAt: row.updatedAt.toISOString(),
      usageCount: _count.values,
    }));
  }

  async create(categoryId: number, dto: CreateAdminCategoryAttributeDto) {
    this.validate(dto.type, dto.options, dto.unit);
    await this.write(async (tx) => {
      await this.category(tx, categoryId);
      await tx.categoryAttribute.create({ data: { ...dto, categoryId } });
    });
    return this.list(categoryId);
  }

  async update(
    categoryId: number,
    id: number,
    dto: UpdateAdminCategoryAttributeDto,
  ) {
    await this.write(async (tx) => {
      await this.category(tx, categoryId);
      const row = await tx.categoryAttribute.findFirst({
        where: { id, categoryId, deletedAt: null },
      });
      if (!row)
        throw new NotFoundException(
          'Không tìm thấy thuộc tính trong danh mục này.',
        );
      if (row.updatedAt.toISOString() !== dto.expectedUpdatedAt)
        throw new ConflictException(
          'Thuộc tính đã thay đổi. Hãy tải lại trước khi sửa.',
        );
      this.validate(row.type, dto.options, dto.unit);
      const previous = Array.isArray(row.options)
        ? row.options.map(String)
        : [];
      if (previous.some((option) => !dto.options.includes(option))) {
        throw new ConflictException(
          'Không xóa hoặc đổi tên lựa chọn cũ vì Seller có thể đang sử dụng. Có thể bổ sung lựa chọn mới.',
        );
      }
      const { expectedUpdatedAt: _expected, ...data } = dto;
      await tx.categoryAttribute.update({ where: { id }, data });
    });
    return this.list(categoryId);
  }

  async remove(categoryId: number, id: number, expectedUpdatedAt: string) {
    await this.write(async (tx) => {
      await this.category(tx, categoryId);
      const row = await tx.categoryAttribute.findFirst({
        where: { id, categoryId, deletedAt: null },
        include: { _count: { select: { values: true } } },
      });
      if (!row)
        throw new NotFoundException(
          'Không tìm thấy thuộc tính trong danh mục này.',
        );
      if (row.updatedAt.toISOString() !== expectedUpdatedAt)
        throw new ConflictException(
          'Thuộc tính đã thay đổi. Hãy tải lại trước khi xóa.',
        );
      if (row._count.values > 0)
        throw new ConflictException(
          'Thuộc tính đang có giá trị trên sản phẩm. Không thể xóa; có thể tắt hiển thị bộ lọc.',
        );
      await tx.categoryAttribute.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
    });
    return { deleted: true };
  }
}
