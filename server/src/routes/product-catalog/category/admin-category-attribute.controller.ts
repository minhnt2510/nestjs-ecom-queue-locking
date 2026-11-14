import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AdminManagementGuard } from '../../identity/auth/guards/admin-management.guard.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import { AdminCategoryAttributeService } from './admin-category-attribute.service.js';
import {
  AdminCategoryAttributeResponseDto,
  CreateAdminCategoryAttributeDto,
  DeleteAdminCategoryAttributeDto,
  UpdateAdminCategoryAttributeDto,
} from './dto/admin-category-attribute.dto.js';

@ApiTags('admin category attributes')
@Controller('manage/categories/:categoryId/attributes')
@UseGuards(AdminManagementGuard)
export class AdminCategoryAttributeController {
  constructor(private readonly service: AdminCategoryAttributeService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.category.read)
  @ApiZodOkResponse(AdminCategoryAttributeResponseDto.schema.array())
  list(@Param('categoryId', ParseIntPipe) categoryId: number) {
    return this.service.list(categoryId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.category.create)
  @ApiZodBody(CreateAdminCategoryAttributeDto)
  @ApiZodOkResponse(AdminCategoryAttributeResponseDto.schema.array())
  create(
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Body() dto: CreateAdminCategoryAttributeDto,
  ) {
    return this.service.create(categoryId, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.category.update)
  @ApiZodBody(UpdateAdminCategoryAttributeDto)
  @ApiZodOkResponse(AdminCategoryAttributeResponseDto.schema.array())
  update(
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAdminCategoryAttributeDto,
  ) {
    return this.service.update(categoryId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.category.delete)
  @ApiZodBody(DeleteAdminCategoryAttributeDto)
  @ApiOkResponse({ description: 'Xóa mềm thuộc tính chưa có giá trị sản phẩm' })
  remove(
    @Param('categoryId', ParseIntPipe) categoryId: number,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DeleteAdminCategoryAttributeDto,
  ) {
    return this.service.remove(categoryId, id, dto.expectedUpdatedAt);
  }
}
