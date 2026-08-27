import { Controller, Get, Query, Param, ParseIntPipe, NotFoundException } from '@nestjs/common';
import { ApiTags, ApiOkResponse } from '@nestjs/swagger';
import { IsPublic } from '../../shared/decorators/is-public.decorator.js';
import { PrismaService } from '../../shared/services/prisma.service.js';
@ApiTags('shops')
@Controller('shops')
export class ShopsController {
  constructor(private readonly prisma: PrismaService) {}
  @IsPublic()
  @Get('search')
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'object' } } })
  async searchShops(@Query('keyword') keyword?: string) {
    if (!keyword) return [];
    return this.prisma.user.findMany({
      where: {
        role: { name: 'SELLER' },
        status: 'ACTIVE',
        shopName: { contains: keyword, mode: 'insensitive' },
      },
      select: { id: true, shopName: true },
      take: 20,
    });
  }

  @IsPublic()
  @Get(':id')
  @ApiOkResponse({ schema: { type: 'object' } })
  async getShop(@Param('id', ParseIntPipe) id: number) {
    const shop = await this.prisma.user.findFirst({
      where: {
        id,
        role: { name: 'SELLER' },
        status: 'ACTIVE',
      },
      select: {
        id: true,
        shopName: true,
        email: true,
        shopSetting: true,
      },
    });
    if (!shop) {
      throw new NotFoundException('Shop not found');
    }
    return shop;
  }
}
