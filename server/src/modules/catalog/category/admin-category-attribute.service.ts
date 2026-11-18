import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import {
  attributeDefs,
  type CategoryAttributeDef,
} from '../../../domain/catalog/category-attributes.js';
import {
  CreateAdminCategoryAttributeDto,
  UpdateAdminCategoryAttributeDto,
} from './dto/admin-category-attribute.dto.js';

/** Admin khai báo thuộc tính theo danh mục (lưu Json trong Category.attributes). */
@Injectable()
export class AdminCategoryAttributeService {
  constructor(private readonly prisma: PrismaService) {}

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

  /** Đọc - sửa - ghi danh sách thuộc tính trong một giao dịch, khóa dòng danh mục. */
  private async mutate(
    categoryId: number,
    fn: (
      defs: CategoryAttributeDef[],
      tx: Prisma.TransactionClient,
    ) => CategoryAttributeDef[] | Promise<CategoryAttributeDef[]>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Category" WHERE id = ${categoryId} FOR UPDATE`;
      const cat = await tx.category.findUnique({ where: { id: categoryId } });
      if (!cat) throw new NotFoundException('Danh mục không tồn tại.');
      const next = await fn(attributeDefs(cat.attributes), tx);
      await tx.category.update({
        where: { id: categoryId },
        data: { attributes: next as unknown as Prisma.InputJsonValue },
      });
    });
    return this.list(categoryId);
  }

  private async usage(tx: Prisma.TransactionClient, code: string) {
    const [row] = await tx.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM "Product" WHERE "deletedAt" IS NULL AND attributes ? ${code}`;
    return Number(row?.n ?? 0);
  }

  async list(categoryId: number) {
    const cat = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!cat) throw new NotFoundException('Danh mục không tồn tại.');
    const defs = attributeDefs(cat.attributes);
    return Promise.all(
      defs.map(async (d, i) => ({
        ...d,
        categoryId,
        sortOrder: i,
        usageCount: await this.usage(this.prisma, d.code),
      })),
    );
  }

  async create(categoryId: number, dto: CreateAdminCategoryAttributeDto) {
    this.validate(dto.type, dto.options, dto.unit);
    return this.mutate(categoryId, (defs) => {
      if (defs.some((d) => d.code === dto.code))
        throw new ConflictException(
          'Mã thuộc tính đã tồn tại. Hãy chọn mã khác.',
        );
      const { sortOrder, ...def } = dto;
      const next = [...defs];
      next.splice(Math.min(sortOrder ?? next.length, next.length), 0, def);
      return next;
    });
  }

  async update(
    categoryId: number,
    code: string,
    dto: UpdateAdminCategoryAttributeDto,
  ) {
    return this.mutate(categoryId, (defs) => {
      const i = defs.findIndex((d) => d.code === code);
      if (i < 0)
        throw new NotFoundException(
          'Không tìm thấy thuộc tính trong danh mục này.',
        );
      const row = defs[i];
      this.validate(row.type, dto.options, dto.unit);
      if (row.options.some((o) => !dto.options.includes(o))) {
        throw new ConflictException(
          'Không xóa hoặc đổi tên lựa chọn cũ vì Seller có thể đang sử dụng. Có thể bổ sung lựa chọn mới.',
        );
      }
      const { sortOrder, ...rest } = dto;
      const next = defs.filter((_, j) => j !== i);
      next.splice(Math.min(sortOrder ?? i, next.length), 0, {
        ...row,
        ...rest,
      });
      return next;
    });
  }

  async remove(categoryId: number, code: string) {
    await this.mutate(categoryId, async (defs, tx) => {
      if (!defs.some((d) => d.code === code))
        throw new NotFoundException(
          'Không tìm thấy thuộc tính trong danh mục này.',
        );
      if ((await this.usage(tx, code)) > 0)
        throw new ConflictException(
          'Thuộc tính đang có giá trị trên sản phẩm. Không thể xóa; có thể tắt hiển thị bộ lọc.',
        );
      return defs.filter((d) => d.code !== code);
    });
    return { deleted: true };
  }
}
