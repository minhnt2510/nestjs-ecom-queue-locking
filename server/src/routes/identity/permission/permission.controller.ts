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
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  CreatePermissionDto,
  PermissionResponseDto,
  UpdatePermissionDto,
} from './dto/permission.dto.js';
import { PermissionService } from './permission.service.js';
import { AdminManagementGuard } from '../auth/guards/admin-management.guard.js';

@ApiTags('permissions')
@Controller('permissions')
@UseGuards(AdminManagementGuard)
export class PermissionController {
  constructor(private readonly permissionService: PermissionService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.permission.read)
  @ApiZodOkResponse(PermissionResponseDto)
  findAll() {
    return this.permissionService.findAll();
  }

  @Post()
  @RequirePermissions(PERMISSIONS.permission.create)
  @ApiZodBody(CreatePermissionDto)
  @ApiZodOkResponse(PermissionResponseDto)
  @ZodSerializerDto(PermissionResponseDto)
  create(@Body() dto: CreatePermissionDto, @CurrentUser() user: AuthUser) {
    return this.permissionService.create(dto, user.sub);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.permission.update)
  @ApiZodBody(UpdatePermissionDto)
  @ApiZodOkResponse(PermissionResponseDto)
  @ZodSerializerDto(PermissionResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePermissionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.permissionService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.permission.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) permission' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.permissionService.remove(id, user.sub);
  }
}
