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
import { PERMISSIONS } from '../../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../../core/decorators/current-user.decorator.js';
import { IsPublic } from '../../../../core/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../../core/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../../core/swagger/api-zod.decorators.js';
import {
  BrandResponseDto,
  CreateBrandDto,
  UpdateBrandDto,
} from './dto/brand.dto.js';
import { BrandService } from './brand.service.js';

@ApiTags('brands')
@Controller('brands')
export class BrandController {
  constructor(private readonly brandService: BrandService) {}

  @IsPublic()
  @Get()
  @ApiZodOkResponse(BrandResponseDto.schema.array())
  findAll() {
    return this.brandService.findAll();
  }

  @IsPublic()
  @Get(':id')
  @ApiZodOkResponse(BrandResponseDto)
  @ZodSerializerDto(BrandResponseDto)
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.brandService.findById(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.brand.create)
  @ApiZodBody(CreateBrandDto)
  @ApiZodOkResponse(BrandResponseDto)
  @ZodSerializerDto(BrandResponseDto)
  create(@Body() dto: CreateBrandDto, @CurrentUser() user: AuthUser) {
    return this.brandService.create(dto, user.sub);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.brand.update)
  @ApiZodBody(UpdateBrandDto)
  @ApiZodOkResponse(BrandResponseDto)
  @ZodSerializerDto(BrandResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBrandDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.brandService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.brand.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) thương hiệu' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.brandService.remove(id, user.sub);
  }
}
