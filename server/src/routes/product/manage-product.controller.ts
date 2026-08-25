import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto } from 'nestjs-zod';
import { ZodSerializerDto } from 'nestjs-zod';
import { z } from 'zod';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../shared/swagger/api-zod.decorators.js';
import {
  CreateProductDto,
  ProductResponseDto,
  UpdateProductDto,
  UpsertProductTranslationDto,
} from './dto/product.dto.js';
import { ProductService } from './product.service.js';

const moderateProductSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
});
class ModerateProductDto extends createZodDto(moderateProductSchema) {}

@ApiTags('manage products')
@Controller('manage/products')
export class ManageProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(ProductResponseDto.schema.array())
  findAll(@CurrentUser() user: AuthUser) {
    return this.productService.findAllManage(user.sub, user.roleName);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.productService.findOneManage(id, user.sub, user.roleName);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.product.create)
  @ApiZodBody(CreateProductDto)
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  create(@Body() dto: CreateProductDto, @CurrentUser() user: AuthUser) {
    return this.productService.create(dto, user.sub);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(UpdateProductDto)
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productService.update(id, dto, user.sub, user.roleName);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.product.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) sản phẩm' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.productService.remove(id, user.sub, user.roleName);
  }

  @Get(':id/translations')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(ProductResponseDto)
  getTranslations(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productService.getTranslations(id, user.sub, user.roleName);
  }

  @Put(':id/translations/:languageId')
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(UpsertProductTranslationDto)
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  upsertTranslation(
    @Param('id', ParseIntPipe) id: number,
    @Param('languageId', ParseIntPipe) languageId: number,
    @Body() dto: UpsertProductTranslationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productService.upsertTranslation(
      id,
      languageId,
      dto,
      user.sub,
      user.roleName,
    );
  }

  @Patch(':id/moderate')
  @RequirePermissions(PERMISSIONS.product.moderate)
  @ApiZodBody(ModerateProductDto)
  @ApiOkResponse({ description: 'Duyệt / từ chối sản phẩm' })
  moderate(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ModerateProductDto,
  ) {
    return this.productService.moderate(id, dto.status);
  }
}
