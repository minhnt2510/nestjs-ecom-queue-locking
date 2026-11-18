import { DEFAULT_SLA } from '../../../domain/orders/order-sla.js';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service.js';
import { MessageService } from '../../../core/messages/messages.js';
import { ShippingService } from '../../../domain/shipping/shipping.service.js';
import { UpdateShopSettingsDto } from './dto/shop-settings.dto.js';

/** Cài đặt chung của sàn trả kèm để giao diện hiển thị (không lưu theo shop). */
function withConstants<S extends object>(shop: S) {
  const { citizenId: _c, ...rest } = shop as S & { citizenId?: unknown };
  return {
    ...rest,
    shippingProvider: 'SIM' as const,
    confirmHours: DEFAULT_SLA.confirmHours,
    handoverHours: DEFAULT_SLA.handoverHours,
  };
}

@Injectable()
export class ShopSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageService: MessageService,
    private readonly shipping: ShippingService,
  ) {}

  async getMySettings(sellerId: number) {
    let settings = await this.prisma.shop.findUnique({
      where: { sellerId },
    });
    if (!settings) {
      const seller = await this.prisma.user.findUniqueOrThrow({
        where: { id: sellerId },
        select: { name: true },
      });
      settings = await this.prisma.shop.create({
        data: { sellerId, name: seller.name, applicationStatus: 'APPROVED' },
      });
    }
    return withConstants(settings);
  }

  async updateMySettings(sellerId: number, dto: UpdateShopSettingsDto) {
    // Đảm bảo đã có settings
    await this.getMySettings(sellerId);

    const data = {
      logo: dto.logo,
      banner: dto.banner,
      description: dto.description,
      pickupAddress: dto.pickupAddress,
      vacationMode: dto.vacationMode,
      pickupProvinceCode: dto.pickupProvinceCode
        ? this.shipping.assertProvince(dto.pickupProvinceCode)
        : dto.pickupProvinceCode,
    };
    return withConstants(
      await this.prisma.shop.update({ where: { sellerId }, data }),
    );
  }

  async getPublicSettings(sellerId: number) {
    const settings = await this.prisma.shop.findUnique({
      where: { sellerId },
    });
    if (!settings) {
      throw new NotFoundException(this.messageService.t('shopNotFound'));
    }
    return withConstants(settings);
  }
}
