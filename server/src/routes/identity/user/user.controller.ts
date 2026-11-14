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
  CreateUserDto,
  UpdateUserDto,
  UserResponseDto,
  BlockUserDto,
} from './dto/user.dto.js';
import { UserService } from './user.service.js';
import { AdminManagementGuard } from '../auth/guards/admin-management.guard.js';

@ApiTags('users')
@Controller('users')
@UseGuards(AdminManagementGuard)
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.user.read)
  @ApiZodOkResponse(UserResponseDto.schema.array())
  findAll() {
    return this.userService.findAll();
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.user.read)
  @ApiZodOkResponse(UserResponseDto)
  @ZodSerializerDto(UserResponseDto)
  findById(@Param('id', ParseIntPipe) id: number) {
    return this.userService.findById(id);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.user.create)
  @ApiZodBody(CreateUserDto)
  @ApiZodOkResponse(UserResponseDto)
  @ZodSerializerDto(UserResponseDto)
  create(@Body() dto: CreateUserDto, @CurrentUser() user: AuthUser) {
    return this.userService.create(dto, user.sub);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.user.update)
  @ApiZodBody(UpdateUserDto)
  @ApiZodOkResponse(UserResponseDto)
  @ZodSerializerDto(UserResponseDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.userService.update(id, dto, user.sub);
  }

  @Patch(':id/block')
  @RequirePermissions(PERMISSIONS.user.update)
  @ApiZodBody(BlockUserDto)
  @ApiZodOkResponse(UserResponseDto)
  @ZodSerializerDto(UserResponseDto)
  toggleBlock(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BlockUserDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.userService.toggleBlock(id, dto.block, user.sub);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.user.delete)
  @ApiOkResponse({ description: 'Xóa (soft delete) user' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.userService.remove(id, user.sub);
  }
}
