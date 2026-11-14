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
import { UseGuards } from '@nestjs/common';
import { SellerRoleGuard } from '../../../shared/guards/seller-role.guard.js';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  CollectionDto,
  CreateCollectionDto,
  ShopPageDto,
  UpdateCollectionDto,
} from './dto/shop-page.dto.js';
import { ShopPageService } from './shop-page.service.js';

/** Bộ sưu tập trên trang shop (GĐ7.7). */
@ApiTags('seller-collections')
@Controller('seller/collections')
@UseGuards(SellerRoleGuard)
export class SellerCollectionController {
  constructor(private readonly page: ShopPageService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.product.read)
  @ApiZodOkResponse(CollectionDto.schema.array())
  list(@CurrentUser() user: AuthUser) {
    return this.page.listCollections(user.shopId);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(CreateCollectionDto)
  @ApiZodOkResponse(CollectionDto)
  create(@Body() dto: CreateCollectionDto, @CurrentUser() user: AuthUser) {
    return this.page.createCollection(user.shopId, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.product.update)
  @ApiZodBody(UpdateCollectionDto)
  @ApiZodOkResponse(CollectionDto)
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCollectionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.page.updateCollection(user.shopId, id, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.product.update)
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.page.removeCollection(user.shopId, id);
  }
}

/** Dữ liệu trang shop cho người mua: bộ sưu tập + khuyến mãi đang chạy (GĐ7.7). */
@ApiTags('shop-page')
@Controller('shops')
export class PublicShopPageController {
  constructor(private readonly page: ShopPageService) {}

  @Get(':id/page')
  @IsPublic()
  @ApiZodOkResponse(ShopPageDto)
  get(@Param('id', ParseIntPipe) id: number) {
    return this.page.page(id);
  }
}
