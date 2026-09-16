import { Body, Controller, Get, Param, ParseIntPipe, Patch, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { ApiZodBody, ApiZodOkResponse } from '../../shared/swagger/api-zod.decorators.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../shared/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../shared/decorators/require-permissions.decorator.js';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import { CreateVnpayPaymentDto, PaymentResponseDto, ReviewRefundDto } from './dto/payment.dto.js';
import { PaymentService } from './payment.service.js';

@ApiTags('payments')
@Controller('buyer/payments')
export class BuyerPaymentController {
  constructor(private readonly payments: PaymentService) {}

  @Post('vnpay')
  @RequirePermissions(PERMISSIONS.order.create)
  @ApiZodBody(CreateVnpayPaymentDto)
  @ApiZodOkResponse(PaymentResponseDto)
  createVnpay(@Body() dto: CreateVnpayPaymentDto, @CurrentUser() user: AuthUser, @Req() request: Request) {
    const forwarded = request.headers['x-forwarded-for'];
    const firstForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
    const rawIp = firstForwarded?.trim() || request.socket.remoteAddress || '127.0.0.1';
    const ipAddress = rawIp.replace(/^::ffff:/, '');
    return this.payments.createVnpay(dto, user.sub, ipAddress);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.order.read)
  @ApiZodOkResponse(PaymentResponseDto)
  findOne(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.payments.findForBuyer(id, user.sub);
  }

  @Post(':id/checkout')
  @RequirePermissions(PERMISSIONS.order.read)
  @ApiZodOkResponse(PaymentResponseDto)
  refreshCheckout(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser, @Req() request: Request) {
    const forwarded = request.headers['x-forwarded-for'];
    const firstForwarded = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0];
    const rawIp = firstForwarded?.trim() || request.socket.remoteAddress || '127.0.0.1';
    return this.payments.refreshCheckout(id, user.sub, rawIp.replace(/^::ffff:/, ''));
  }

}

@ApiTags('VNPAY IPN')
@Controller('webhooks/vnpay')
export class VnpayWebhookController {
  constructor(private readonly payments: PaymentService) {}

  @Get()
  @IsPublic()
  receive(@Query() query: Record<string, string | undefined>) {
    return this.payments.receiveVnpayIpn(query);
  }
}

@ApiTags('manage payments')
@Controller('manage/payments')
export class ManagePaymentController {
  constructor(private readonly payments: PaymentService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.finance.manage)
  findAll(@Query('status') status?: string) {
    return this.payments.findManage(status);
  }

  @Patch(':id/refund')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodBody(ReviewRefundDto)
  reviewRefund(@Param('id', ParseIntPipe) id: number, @Body() dto: ReviewRefundDto, @CurrentUser() user: AuthUser) {
    return this.payments.markRefunded(id, dto.note, user.sub);
  }
}
