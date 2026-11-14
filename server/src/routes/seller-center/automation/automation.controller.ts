import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { SellerRoleGuard } from '../../../shared/guards/seller-role.guard.js';
import { AutomationService } from './automation.service.js';
import { UpdateAutomationDto } from './dto/automation.dto.js';

/** Tự động hoá cho người bán: cấu hình quy tắc, chạy ngay, xem nhật ký */
@ApiTags('seller-automation')
@Controller('seller/automation')
@UseGuards(SellerRoleGuard)
export class AutomationController {
  constructor(private readonly service: AutomationService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser) {
    return this.service.overview(user.shopId);
  }

  @Put()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateAutomationDto) {
    return this.service.update(user.shopId, dto);
  }

  @Post('run/:rule')
  run(@CurrentUser() user: AuthUser, @Param('rule') rule: string) {
    return this.service.runNow(user.shopId, rule);
  }
}
