import {
  Controller,
  Get,
  Query,
  Param,
  ParseIntPipe,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOkResponse } from '@nestjs/swagger';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { soldByShop } from '../../../shared/utils/sold-count.js';

@ApiTags('shops')
@Controller('shops')
export class ShopsController {
  constructor(private readonly prisma: PrismaService) {}

  @IsPublic()
  @Get('search')
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'object' } } })
  async searchShops(@Query('keyword') keyword?: string) {
    const where: any = {
      role: { name: 'SELLER' },
      status: 'ACTIVE',
    };
    if (keyword && keyword.trim()) {
      where.shopName = { contains: keyword.trim(), mode: 'insensitive' };
    }

    const shops = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        shopName: true,
        email: true,
        avatar: true,
        createdAt: true,
        shopSetting: {
          select: {
            logo: true,
            banner: true,
            description: true,
            vacationMode: true,
            pickupAddress: true,
            pickupProvinceCode: true,
          },
        },
        _count: {
          select: {
            createdProducts: {
              where: { deletedAt: null, isPublic: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return shops.map((s) => ({
      id: s.id,
      shopName: s.shopName || 'Gian Hàng',
      email: s.email,
      avatar: s.avatar,
      createdAt: s.createdAt,
      shopSetting: s.shopSetting,
      productCount: s._count?.createdProducts ?? 0,
    }));
  }

  @IsPublic()
  @Get('featured')
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'object' } } })
  async getFeaturedShops() {
    const shops = await this.prisma.user.findMany({
      where: {
        role: { name: 'SELLER' },
        status: 'ACTIVE',
      },
      select: {
        id: true,
        shopName: true,
        email: true,
        avatar: true,
        createdAt: true,
        shopSetting: {
          select: {
            logo: true,
            banner: true,
            description: true,
            vacationMode: true,
            pickupAddress: true,
            pickupProvinceCode: true,
          },
        },
        _count: {
          select: {
            createdProducts: {
              where: { deletedAt: null, isPublic: true },
            },
          },
        },
      },
      orderBy: {
        createdProducts: {
          _count: 'desc',
        },
      },
      take: 8,
    });

    return shops.map((s) => ({
      id: s.id,
      shopName: s.shopName || 'Gian Hàng',
      email: s.email,
      avatar: s.avatar,
      createdAt: s.createdAt,
      shopSetting: s.shopSetting,
      productCount: s._count?.createdProducts ?? 0,
    }));
  }

  @IsPublic()
  @Get(':id')
  @ApiOkResponse({
    schema: {
      type: 'object',
      additionalProperties: true,
      required: ['id', 'productCount', 'followersCount', 'soldCount'],
      properties: {
        id: { type: 'number' },
        productCount: { type: 'number' },
        followersCount: { type: 'number' },
        soldCount: {
          type: 'number',
          description: 'Đã bán: đơn đã giao trừ phần đã hoàn trả',
        },
      },
    },
  })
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
        avatar: true,
        createdAt: true,
        shopSetting: true,
        _count: {
          select: {
            createdProducts: {
              where: { deletedAt: null, isPublic: true },
            },
            sellerFollowers: true,
          },
        },
      },
    });
    if (!shop) {
      throw new NotFoundException('Shop not found');
    }
    return {
      ...shop,
      productCount: shop._count?.createdProducts ?? 0,
      followersCount: shop._count?.sellerFollowers ?? 0,
      soldCount: await soldByShop(this.prisma, shop.id),
    };
  }
}
