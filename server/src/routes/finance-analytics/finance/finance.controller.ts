import { Body, Controller, Get, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  CreateWithdrawalDto,
  FinanceSummaryResponseDto,
  PayoutAccountDto,
  PayoutAccountResponseDto,
  TransactionListResponseDto,
  WithdrawalListResponseDto,
  WithdrawalResponseDto,
} from './dto/finance.dto.js';
import { FinanceService } from './finance.service.js';
import { WithdrawalService } from './withdrawal.service.js';

@ApiTags('finance')
@Controller('finance')
export class FinanceController {
  constructor(
    private readonly financeService: FinanceService,
    private readonly withdrawalService: WithdrawalService,
  ) {}

  @Get('summary')
  @RequirePermissions(PERMISSIONS.finance.read)
  @ApiZodOkResponse(FinanceSummaryResponseDto)
  @ZodSerializerDto(FinanceSummaryResponseDto)
  summary(@CurrentUser() user: AuthUser) {
    return this.financeService.summary(user.shopId);
  }

  @Get('transactions')
  @RequirePermissions(PERMISSIONS.finance.read)
  @ApiZodOkResponse(TransactionListResponseDto)
  @ZodSerializerDto(TransactionListResponseDto)
  transactions(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.financeService.transactions(
      user!.sub,
      Number(page ?? 1),
      Number(limit ?? 10),
    );
  }

  /** Tài khoản ngân hàng nhận tiền của shop (dùng mặc định cho lệnh rút) */
  @Get('payout-account')
  @RequirePermissions(PERMISSIONS.finance.read)
  @ApiZodOkResponse(PayoutAccountResponseDto)
  @ZodSerializerDto(PayoutAccountResponseDto)
  payoutAccount(@CurrentUser() user: AuthUser) {
    return this.financeService.getPayoutAccount(user.shopId);
  }

  @Put('payout-account')
  @RequirePermissions(PERMISSIONS.finance.withdraw)
  @ApiZodBody(PayoutAccountDto)
  @ApiZodOkResponse(PayoutAccountResponseDto)
  @ZodSerializerDto(PayoutAccountResponseDto)
  savePayoutAccount(
    @Body() dto: PayoutAccountDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.financeService.savePayoutAccount(user.shopId, dto);
  }

  @Post('withdrawals')
  @RequirePermissions(PERMISSIONS.finance.withdraw)
  @ApiZodBody(CreateWithdrawalDto)
  @ApiZodOkResponse(WithdrawalResponseDto)
  @ZodSerializerDto(WithdrawalResponseDto)
  createWithdrawal(
    @Body() dto: CreateWithdrawalDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.withdrawalService.createWithdrawal(user.shopId, dto);
  }

  @Get('withdrawals')
  @RequirePermissions(PERMISSIONS.finance.read)
  @ApiZodOkResponse(WithdrawalListResponseDto)
  @ZodSerializerDto(WithdrawalListResponseDto)
  withdrawals(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.withdrawalService.listWithdrawals(
      user!.sub,
      Number(page ?? 1),
      Number(limit ?? 10),
    );
  }
}
