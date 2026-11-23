import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsPublic } from '../../../../core/decorators/is-public.decorator.js';
import { ApiZodOkResponse } from '../../../../core/swagger/api-zod.decorators.js';
import { ShopPageDto } from './dto/shop-page.dto.js';
import { ShopPageService } from './shop-page.service.js';

/** Dữ liệu trang shop cho người mua: khuyến mãi đang chạy (GĐ7.7). */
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
