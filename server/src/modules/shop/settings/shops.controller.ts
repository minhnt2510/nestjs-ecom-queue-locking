import {
  Controller,
  Get,
  Query,
  Param,
  ParseIntPipe,
  NotFoundException,
} from '@nestjs/common';
import { ApiTags, ApiOkResponse } from '@nestjs/swagger';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { soldByShop } from '../../../common/utils/sold-count.js';

@ApiTags('shops')
@Controller('shops')
export class ShopsController {
  constructor(private readonly prisma: PrismaService) {}

  @IsPublic()
  @Get('search')
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'object' } } })
  async searchShops(@Query('keyword') keyword?: string) {
    const where: any = {
      role: 'SELLER',
      status: 'ACTIVE',
    };
    if (keyword && keyword.trim()) {
      where.shop = { name: { contains: keyword.trim(), mode: 'insensitive' } };
    }

    const shops = await this.prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        avatar: true,
        createdAt: true,
        shop: {
          select: {
            name: true,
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
            products: {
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
      shopName: s.shop?.name || 'Gian Hàng',
      email: s.email,
      avatar: s.avatar,
      createdAt: s.createdAt,
      shop: s.shop,
      productCount: s._count?.products ?? 0,
    }));
  }

  @IsPublic()
  @Get('featured')
  @ApiOkResponse({ schema: { type: 'array', items: { type: 'object' } } })
  async getFeaturedShops() {
    const shops = await this.prisma.user.findMany({
      where: {
        role: 'SELLER',
        status: 'ACTIVE',
      },
      select: {
        id: true,
        email: true,
        avatar: true,
        createdAt: true,
        shop: {
          select: {
            name: true,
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
            products: {
              where: { deletedAt: null, isPublic: true },
            },
          },
        },
      },
      orderBy: {
        products: {
          _count: 'desc',
        },
      },
      take: 8,
    });

    return shops.map((s) => ({
      id: s.id,
      shopName: s.shop?.name || 'Gian Hàng',
      email: s.email,
      avatar: s.avatar,
      createdAt: s.createdAt,
      shop: s.shop,
      productCount: s._count?.products ?? 0,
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
        role: 'SELLER',
        status: 'ACTIVE',
      },
      select: {
        id: true,
        email: true,
        avatar: true,
        createdAt: true,
        // Chỉ trường công khai — không trả CCCD, tài khoản nhận tiền, hồ sơ duyệt shop
        shop: {
          select: {
            name: true,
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
            products: {
              where: { deletedAt: null, isPublic: true },
            },
            followers: true,
          },
        },
      },
    });
    if (!shop) {
      throw new NotFoundException('Shop not found');
    }
    return {
      ...shop,
      shopName: shop.shop?.name || 'Gian Hàng',
      productCount: shop._count?.products ?? 0,
      followersCount: shop._count?.followers ?? 0,
      soldCount: await soldByShop(this.prisma, shop.id),
    };
  }
}
