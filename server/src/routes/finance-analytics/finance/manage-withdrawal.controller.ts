import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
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
  CompletePayoutBatchDto,
  CreatePayoutBatchDto,
  MarkPayoutDto,
  PayoutBatchDetailResponseDto,
  PayoutBatchExportResponseDto,
  PayoutBatchListResponseDto,
  ReviewWithdrawalDto,
  WithdrawalManageListResponseDto,
  WithdrawalResponseDto,
} from './dto/finance.dto.js';
import { FinanceService } from './finance.service.js';

@ApiTags('manage withdrawals')
@Controller('manage/withdrawals')
export class ManageWithdrawalController {
  constructor(private readonly financeService: FinanceService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodOkResponse(WithdrawalManageListResponseDto)
  @ZodSerializerDto(WithdrawalManageListResponseDto)
  findAll(
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.financeService.listAllWithdrawals(
      status,
      Number(page ?? 1),
      Number(limit ?? 10),
    );
  }

  @Patch(':id/status')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodBody(ReviewWithdrawalDto)
  @ApiZodOkResponse(WithdrawalResponseDto)
  @ZodSerializerDto(WithdrawalResponseDto)
  review(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewWithdrawalDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.financeService.reviewWithdrawal(id, dto, user.sub);
  }

  /** Kết quả chuyển tiền của một lệnh đã duyệt: đã chi (kèm mã giao dịch) hoặc lỗi (trả lại ví). */
  @Patch(':id/payout')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodBody(MarkPayoutDto)
  @ApiZodOkResponse(WithdrawalResponseDto)
  @ZodSerializerDto(WithdrawalResponseDto)
  markPayout(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: MarkPayoutDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.financeService.markPayout(id, dto, user.sub);
  }

  @Get('batches')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodOkResponse(PayoutBatchListResponseDto)
  @ZodSerializerDto(PayoutBatchListResponseDto)
  batches(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.financeService.listPayoutBatches(
      Number(page ?? 1),
      Number(limit ?? 10),
    );
  }

  /** Gom các lệnh đã duyệt chưa vào đợt chi nào thành một đợt chi */
  @Post('batches')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodBody(CreatePayoutBatchDto)
  @ApiZodOkResponse(PayoutBatchDetailResponseDto)
  @ZodSerializerDto(PayoutBatchDetailResponseDto)
  createBatch(
    @Body() dto: CreatePayoutBatchDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.financeService.createPayoutBatch(dto, user.sub);
  }

  @Get('batches/:id')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodOkResponse(PayoutBatchDetailResponseDto)
  @ZodSerializerDto(PayoutBatchDetailResponseDto)
  batch(@Param('id', ParseIntPipe) id: number) {
    return this.financeService.getPayoutBatch(id);
  }

  /** File CSV danh sách chuyển khoản của đợt chi */
  @Get('batches/:id/export')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodOkResponse(PayoutBatchExportResponseDto)
  @ZodSerializerDto(PayoutBatchExportResponseDto)
  exportBatch(@Param('id', ParseIntPipe) id: number) {
    return this.financeService.exportPayoutBatch(id);
  }

  /** Đã chuyển khoản hàng loạt: mọi lệnh còn chờ trong đợt chuyển sang Đã chi */
  @Post('batches/:id/complete')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodBody(CompletePayoutBatchDto)
  @ApiZodOkResponse(PayoutBatchDetailResponseDto)
  @ZodSerializerDto(PayoutBatchDetailResponseDto)
  completeBatch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CompletePayoutBatchDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.financeService.completePayoutBatch(id, dto, user.sub);
  }
}
