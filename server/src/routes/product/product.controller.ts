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
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../shared/decorators/is-public.decorator.js';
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

@ApiTags('products')
@Controller()
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @IsPublic()
  @Get('products')
  @ApiZodOkResponse(ProductResponseDto)
  findAllPublic() {
    return this.productService.findAllPublic();
  }

  @IsPublic()
  @Get('products/:id')
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  findPublicById(@Param('id', ParseIntPipe) id: number) {
    return this.productService.findPublicById(id);
  }

  @Get('manage/products')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(ProductResponseDto)
  findAllManage(@CurrentUser() user: AuthUser) {
    return this.productService.findAllManage(user.sub, user.roleName);
  }

  @Get('manage/products/:id')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  findOneManage(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productService.findOneManage(id, user.sub, user.roleName);
  }

  @Post('manage/products')
  @RequirePermissions(PERMISSIONS.product.create)
  @ApiZodBody(CreateProductDto)
  @ApiZodOkResponse(ProductResponseDto)
  @ZodSerializerDto(ProductResponseDto)
  create(@Body() dto: CreateProductDto, @CurrentUser() user: AuthUser) {
    return this.productService.create(dto, user.sub);
  }

  @Patch('manage/products/:id')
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

  @Delete('manage/products/:id')
  @RequirePermissions(PERMISSIONS.product.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) sản phẩm' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productService.remove(id, user.sub, user.roleName);
  }

  @Get('manage/products/:id/translations')
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(ProductResponseDto)
  getTranslations(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.productService.getTranslations(id, user.sub, user.roleName);
  }

  @Put('manage/products/:id/translations/:languageId')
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
}
