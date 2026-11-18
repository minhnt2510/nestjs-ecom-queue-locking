import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../core/swagger/api-zod.decorators.js';
import {
  CategoryResponseDto,
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/category.dto.js';
import { CategoryService } from './category.service.js';

@ApiTags('categories')
@Controller('categories')
export class CategoryController {
  constructor(private readonly categoryService: CategoryService) {}

  @IsPublic()
  @Get()
  @ApiZodOkResponse(CategoryResponseDto.schema.array())
  findAll() {
    return this.categoryService.findAll();
  }

  @IsPublic()
  @Get(':id')
  @ApiZodOkResponse(CategoryResponseDto)
  @ZodSerializerDto(CategoryResponseDto)
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.categoryService.findById(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.category.create)
  @ApiZodBody(CreateCategoryDto)
  @ApiZodOkResponse(CategoryResponseDto)
  @ZodSerializerDto(CategoryResponseDto)
  create(@Body() dto: CreateCategoryDto, @CurrentUser() user: AuthUser) {
    return this.categoryService.create(dto, user.sub);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.category.update)
  @ApiZodBody(UpdateCategoryDto)
  @ApiZodOkResponse(CategoryResponseDto)
  @ZodSerializerDto(CategoryResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.categoryService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.category.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) danh mục' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.categoryService.remove(id, user.sub);
  }
}
