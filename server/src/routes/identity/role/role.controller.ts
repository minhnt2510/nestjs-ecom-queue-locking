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
  AssignPermissionsDto,
  CreateRoleDto,
  RoleDetailResponseDto,
  RoleResponseDto,
  UpdateRoleDto,
} from './dto/role.dto.js';
import { RoleService } from './role.service.js';
import { AdminManagementGuard } from '../auth/guards/admin-management.guard.js';

@ApiTags('roles')
@Controller('roles')
@UseGuards(AdminManagementGuard)
export class RoleController {
  constructor(private readonly roleService: RoleService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.role.read)
  @ApiZodOkResponse(RoleResponseDto.schema.array())
  findAll() {
    return this.roleService.findAll();
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.role.read)
  @ApiZodOkResponse(RoleDetailResponseDto)
  @ZodSerializerDto(RoleDetailResponseDto)
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.roleService.findById(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.role.create)
  @ApiZodBody(CreateRoleDto)
  @ApiZodOkResponse(RoleResponseDto)
  @ZodSerializerDto(RoleResponseDto)
  create(@Body() dto: CreateRoleDto, @CurrentUser() user: AuthUser) {
    return this.roleService.create(dto, user.sub);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.role.update)
  @ApiZodBody(UpdateRoleDto)
  @ApiZodOkResponse(RoleResponseDto)
  @ZodSerializerDto(RoleResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.roleService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.role.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) role' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.roleService.remove(id, user.sub);
  }

  @Post(':id/permissions')
  @RequirePermissions(PERMISSIONS.role.assign)
  @ApiZodBody(AssignPermissionsDto)
  @ApiOkResponse({ description: 'Gán permissions cho role' })
  assignPermissions(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignPermissionsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.roleService.assignPermissions(id, dto, user.sub);
  }

  @Delete(':id/permissions/:permissionId')
  @RequirePermissions(PERMISSIONS.role.assign)
  @ApiOkResponse({ description: 'Gỡ permission khỏi role' })
  removePermission(
    @Param('id', ParseIntPipe) id: number,
    @Param('permissionId', ParseIntPipe) permissionId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.roleService.removePermission(id, permissionId, user.sub);
  }
}
