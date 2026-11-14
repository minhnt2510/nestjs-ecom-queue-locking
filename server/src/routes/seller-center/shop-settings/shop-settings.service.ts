import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../shared/services/prisma.service.js';
import { MessageService } from '../../../shared/messages/index.js';
import { ShippingService } from '../../../shared/shipping/shipping.service.js';
import { UpdateShopSettingsDto } from './dto/shop-settings.dto.js';

@Injectable()
export class ShopSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly messageService: MessageService,
    private readonly shipping: ShippingService,
  ) {}

  async getMySettings(sellerId: number) {
    let settings = await this.prisma.shopSetting.findUnique({
      where: { sellerId },
    });
    if (!settings) {
      settings = await this.prisma.shopSetting.create({
        data: { sellerId },
      });
    }
    return settings;
  }

  async updateMySettings(sellerId: number, dto: UpdateShopSettingsDto) {
    // Đảm bảo đã có settings
    await this.getMySettings(sellerId);

    // Convert to arbitrary any to pass Prisma JSON type check safely or use Prisma.InputJsonValue
    const updateData: any = { ...dto };
    if (dto.pickupProvinceCode)
      updateData.pickupProvinceCode = await this.shipping.assertProvince(
        dto.pickupProvinceCode,
      );
    if (updateData.shippingChannels === null)
      updateData.shippingChannels = undefined;
    if (updateData.operatingHours === null)
      updateData.operatingHours = undefined;

    return this.prisma.shopSetting.update({
      where: { sellerId },
      data: updateData,
    });
  }

  async getPublicSettings(sellerId: number) {
    const settings = await this.prisma.shopSetting.findUnique({
      where: { sellerId },
    });
    if (!settings) {
      throw new NotFoundException(this.messageService.t('shopNotFound'));
    }
    return settings;
  }
}
