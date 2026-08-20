import {
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import { ApiZodOkResponse } from '../../shared/swagger/api-zod.decorators.js';
import { WishlistItemResponseDto } from './dto/wishlist.dto.js';
import { WishlistService } from './wishlist.service.js';

@ApiTags('wishlist')
@Controller('wishlist')
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.wishlist.read)
  @ApiZodOkResponse(WishlistItemResponseDto.schema.array())
  findAll(@CurrentUser() user: AuthUser) {
    return this.wishlistService.findAll(user.sub);
  }

  @Post(':productId')
  @RequirePermissions(PERMISSIONS.wishlist.create)
  @ApiOkResponse({ description: 'Thêm sản phẩm vào danh sách yêu thích' })
  add(
    @Param('productId', ParseIntPipe) productId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.wishlistService.add(user.sub, productId);
  }

  @Delete(':productId')
  @RequirePermissions(PERMISSIONS.wishlist.delete)
  @ApiOkResponse({ description: 'Xóa sản phẩm khỏi danh sách yêu thích' })
  remove(
    @Param('productId', ParseIntPipe) productId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.wishlistService.remove(user.sub, productId);
  }
}
