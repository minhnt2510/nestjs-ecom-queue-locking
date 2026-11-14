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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { AdminManagementGuard } from '../../identity/auth/guards/admin-management.guard.js';
import { CuratorService } from './curator.service.js';
import {
  AddShowcaseItemDto,
  RegisterCuratorDto,
  ReorderShowcaseDto,
  ReviewCuratorDto,
  UpdateCuratorDto,
  UpdateShowcaseItemDto,
} from './dto/curator.dto.js';

/** Curator — người dùng (hồ sơ & tủ hàng của tôi) và trang công khai */
@ApiTags('curator')
@Controller()
export class CuratorController {
  constructor(private readonly service: CuratorService) {}

  @Post('curator/register')
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterCuratorDto) {
    return this.service.register(user, dto);
  }

  @Get('curator/me')
  me(@CurrentUser() user: AuthUser) {
    return this.service.getMine(user.sub);
  }

  @Patch('curator/me')
  updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateCuratorDto) {
    return this.service.updateMine(user.sub, dto);
  }

  @Post('curator/me/showcase')
  addItem(@CurrentUser() user: AuthUser, @Body() dto: AddShowcaseItemDto) {
    return this.service.addItem(user.sub, dto);
  }

  @Put('curator/me/showcase/order')
  reorder(@CurrentUser() user: AuthUser, @Body() dto: ReorderShowcaseDto) {
    return this.service.reorder(user.sub, dto);
  }

  @Patch('curator/me/showcase/:productId')
  updateItem(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseIntPipe) productId: number,
    @Body() dto: UpdateShowcaseItemDto,
  ) {
    return this.service.updateItem(user.sub, productId, dto);
  }

  @Delete('curator/me/showcase/:productId')
  removeItem(
    @CurrentUser() user: AuthUser,
    @Param('productId', ParseIntPipe) productId: number,
  ) {
    return this.service.removeItem(user.sub, productId);
  }

  @IsPublic()
  @Get('curators')
  listPublic() {
    return this.service.listPublic();
  }

  @IsPublic()
  @Get('curators/:id')
  getPublic(@Param('id', ParseIntPipe) id: number) {
    return this.service.getPublic(id);
  }

  @IsPublic()
  @Post('curators/:id/click')
  click(@Param('id', ParseIntPipe) id: number) {
    return this.service.click(id);
  }
}

/** Curator — quản trị sàn duyệt hồ sơ */
@ApiTags('manage-curators')
@Controller('manage/curators')
@UseGuards(AdminManagementGuard)
export class ManageCuratorController {
  constructor(private readonly service: CuratorService) {}

  @Get()
  list(@Query('status') status?: string) {
    return this.service.adminList(status);
  }

  @Post(':id/approve')
  approve(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.service.approve(id, admin);
  }

  @Post(':id/reject')
  reject(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() admin: AuthUser,
    @Body() dto: ReviewCuratorDto,
  ) {
    return this.service.reject(id, admin, dto.reason);
  }

  @Post(':id/suspend')
  suspend(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() admin: AuthUser,
    @Body() dto: ReviewCuratorDto,
  ) {
    return this.service.suspend(id, admin, dto.reason);
  }
}
