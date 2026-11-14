import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import { CartService } from './cart.service.js';
import {
  AddCartItemDto,
  CartGroupResponseDto,
  CartQuoteDto,
  CartQuoteResponseDto,
  UpdateCartItemDto,
} from './dto/cart.dto.js';

@ApiTags('cart')
@Controller('cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.cart.read)
  @ApiZodOkResponse(CartGroupResponseDto.schema.array())
  getCart(@CurrentUser() user: AuthUser) {
    return this.cartService.getCart(user.sub);
  }

  /** GĐ2: báo giá giỏ hàng theo PricingService (giá từng dòng, tổng theo shop, lỗi voucher). */
  @Post('quote')
  @HttpCode(200)
  @RequirePermissions(PERMISSIONS.cart.read)
  @ApiZodBody(CartQuoteDto)
  @ApiZodOkResponse(CartQuoteResponseDto)
  quote(@Body() dto: CartQuoteDto, @CurrentUser() user: AuthUser) {
    return this.cartService.quote(user.sub, dto);
  }

  @Post()
  @RequirePermissions(PERMISSIONS.cart.create)
  @ApiZodBody(AddCartItemDto)
  @ApiOkResponse({ description: 'Thêm sản phẩm vào giỏ hàng' })
  addItem(@Body() dto: AddCartItemDto, @CurrentUser() user: AuthUser) {
    return this.cartService.addItem(user.sub, dto);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.cart.update)
  @ApiZodBody(UpdateCartItemDto)
  @ApiOkResponse({ description: 'Cập nhật số lượng sản phẩm trong giỏ hàng' })
  updateItem(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCartItemDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.cartService.updateItem(id, user.sub, dto);
  }

  @Delete(':id')
  @RequirePermissions(PERMISSIONS.cart.delete)
  @ApiOkResponse({ description: 'Xóa sản phẩm khỏi giỏ hàng' })
  removeItem(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.cartService.removeItem(id, user.sub);
  }
}
