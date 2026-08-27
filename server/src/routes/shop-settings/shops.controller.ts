import { Controller, Get, Query } from '@nestjs/common';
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
}
