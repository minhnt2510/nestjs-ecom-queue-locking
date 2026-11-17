import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../../shared/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  CreateVnpayPaymentDto,
  PaymentResponseDto,
  ReviewRefundDto,
} from './dto/payment.dto.js';
import { PaymentRefundService } from './payment-refund.service.js';
import { PaymentWebhookService } from './payment-webhook.service.js';
import { PaymentService } from './payment.service.js';

@ApiTags('payments')
@Controller('buyer/payments')
export class BuyerPaymentController {
  constructor(
    private readonly payments: PaymentService,
    private readonly webhooks: PaymentWebhookService,
  ) {}

  @Post('vnpay')
  @RequirePermissions(PERMISSIONS.order.create)
  @ApiZodBody(CreateVnpayPaymentDto)
  @ApiZodOkResponse(PaymentResponseDto)
  createVnpay(
    @Body() dto: CreateVnpayPaymentDto,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    const forwarded = request.headers['x-forwarded-for'];
    const firstForwarded = Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded?.split(',')[0];
    const rawIp =
      firstForwarded?.trim() || request.socket.remoteAddress || '127.0.0.1';
    const ipAddress = rawIp.replace(/^::ffff:/, '');
    return this.payments.createVnpay(dto, user.sub, ipAddress);
  }

  /** Chuyển khoản VietQR vào tài khoản của sàn; SePay xác nhận tự động khi tiền vào. */
  @Post('vietqr')
  @RequirePermissions(PERMISSIONS.order.create)
  @ApiZodBody(CreateVnpayPaymentDto)
  @ApiZodOkResponse(PaymentResponseDto)
  createVietqr(
    @Body() dto: CreateVnpayPaymentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.payments.createVietqr(dto, user.sub);
  }

  @Get('vnpay/return')
  @IsPublic()
  @ApiZodOkResponse(PaymentResponseDto)
  handleVnpayReturn(@Query() query: Record<string, string | undefined>) {
    return this.webhooks.handleVnpayReturn(query);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.order.read)
  @ApiZodOkResponse(PaymentResponseDto)
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.payments.findForBuyer(id, user.sub);
  }

  @Post(':id/checkout')
  @RequirePermissions(PERMISSIONS.order.read)
  @ApiZodOkResponse(PaymentResponseDto)
  refreshCheckout(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ) {
    const forwarded = request.headers['x-forwarded-for'];
    const firstForwarded = Array.isArray(forwarded)
      ? forwarded[0]
      : forwarded?.split(',')[0];
    const rawIp =
      firstForwarded?.trim() || request.socket.remoteAddress || '127.0.0.1';
    return this.payments.refreshCheckout(
      id,
      user.sub,
      rawIp.replace(/^::ffff:/, ''),
    );
  }
}

@ApiTags('VNPAY IPN')
@Controller('webhooks/vnpay')
export class VnpayWebhookController {
  constructor(private readonly webhooks: PaymentWebhookService) {}

  @Post('return')
  @IsPublic()
  @HttpCode(HttpStatus.OK)
  receiveReturn(
    @Body() body: Record<string, string | undefined>,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('cache-control', 'no-store');
    return this.webhooks.receiveVnpayReturn(body ?? {});
  }

  @Get()
  @IsPublic()
  receiveGet(
    @Query() query: Record<string, string | undefined>,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('cache-control', 'no-store');
    return this.webhooks.receiveVnpayIpn(query);
  }

  @Post()
  @IsPublic()
  @HttpCode(HttpStatus.OK)
  receivePost(
    @Query() query: Record<string, string | undefined>,
    @Body() body: Record<string, string | undefined> | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    res.setHeader('cache-control', 'no-store');
    // VNPay may post IPN as either GET (query) or POST (form body).
    // Merge body first so explicit form fields override query duplicates.
    const merged: Record<string, string | undefined> = {
      ...(query ?? {}),
      ...((body as Record<string, string | undefined>) ?? {}),
    };
    return this.webhooks.receiveVnpayIpn(merged);
  }
}

/** SePay gọi khi tài khoản nhận tiền có biến động. Xác thực bằng header `Authorization: Apikey <SEPAY_API_KEY>`. */
@ApiTags('SePay webhook')
@Controller('webhooks/sepay')
export class SepayWebhookController {
  constructor(private readonly webhooks: PaymentWebhookService) {}

  @Post()
  @IsPublic()
  @HttpCode(HttpStatus.OK)
  receive(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: Record<string, unknown> | undefined,
  ) {
    return this.webhooks.receiveSepayWebhook(authorization, body ?? {});
  }
}

@ApiTags('manage payments')
@Controller('manage/payments')
export class ManagePaymentController {
  constructor(private readonly refunds: PaymentRefundService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.finance.manage)
  findAll(@Query('status') status?: string) {
    return this.refunds.findManage(status);
  }

  @Patch(':id/refund')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodBody(ReviewRefundDto)
  reviewRefund(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewRefundDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.refunds.markRefunded(id, dto.note, user.sub);
  }
}
