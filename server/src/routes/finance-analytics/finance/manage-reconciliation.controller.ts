import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import { ApiZodOkResponse } from '../../../shared/swagger/api-zod.decorators.js';
import { ReconciliationReportDto } from './dto/reconciliation.dto.js';
import { ReconciliationService } from './reconciliation.service.js';

@ApiTags('manage finance')
@Controller('manage/finance')
export class ManageReconciliationController {
  constructor(private readonly reconciliationService: ReconciliationService) {}

  /** Đối soát tài chính (chỉ đọc): ví shop, doanh thu, giao dịch VNPAY, hoàn tiền đang chờ. */
  @Get('reconciliation')
  @RequirePermissions(PERMISSIONS.finance.manage)
  @ApiZodOkResponse(ReconciliationReportDto)
  reconciliation() {
    return this.reconciliationService.report();
  }
}
