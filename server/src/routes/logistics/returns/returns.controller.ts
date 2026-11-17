import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import { SellerRoleGuard } from '../../../shared/guards/seller-role.guard.js';
import { AdminManagementGuard } from '../../identity/auth/guards/admin-management.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  ApproveReturnDto,
  CreateReturnDto,
  DisputeReturnDto,
  MarkRefundPaidDto,
  ReceiveReturnDto,
  RejectReturnDto,
  ShopDisputeReturnDto,
  ResolveDisputeDto,
  ReturnAiReviewDto,
  ReturnChatDto,
  ReturnCaseDto,
  ReturnDto,
  ReturnEligibilityDto,
  ReturnListQueryDto,
} from './dto/returns.dto.js';
import { ReturnsService } from './returns.service.js';
import { ReturnDisputeService } from './return-dispute.service.js';
import { ReturnRefundService } from './return-refund.service.js';
import { ShopReturnsService } from './shop-returns.service.js';

/** Người mua trả hàng một phần (GĐ8.2). */
@ApiTags('returns')
@Controller('returns')
export class BuyerReturnsController {
  constructor(private readonly returns: ReturnsService) {}

  @Get('orders/:orderId/eligibility')
  @ApiZodOkResponse(ReturnEligibilityDto)
  eligibility(
    @Param('orderId', ParseIntPipe) orderId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returns.eligibility(orderId, user.sub);
  }

  @Get()
  @ApiZodOkResponse(ReturnDto.schema.array())
  mine(@CurrentUser() user: AuthUser) {
    return this.returns.mine(user.sub);
  }

  @Post()
  @ApiZodBody(CreateReturnDto)
  @ApiZodOkResponse(ReturnDto)
  create(@Body() dto: CreateReturnDto, @CurrentUser() user: AuthUser) {
    return this.returns.create(user.sub, dto);
  }

  @Post(':id/cancel')
  @ApiZodOkResponse(ReturnDto)
  cancel(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.returns.cancel(id, user.sub);
  }

  @Post(':id/shipped')
  @ApiZodOkResponse(ReturnDto)
  shipped(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returns.markShipped(id, user.sub);
  }

  @Post(':id/dispute')
  @ApiZodBody(DisputeReturnDto)
  @ApiZodOkResponse(ReturnDto)
  dispute(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DisputeReturnDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.returns.dispute(id, user.sub, dto.note);
  }
}

/** Shop xử lý trả hàng (GĐ8.3–8.4). */
@ApiTags('seller-returns')
@Controller('seller/returns')
@UseGuards(SellerRoleGuard)
export class SellerReturnsController {
  constructor(
    private readonly refunds: ReturnRefundService,
    private readonly shopReturns: ShopReturnsService,
  ) {}

  @Get()
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(ReturnDto.schema.array())
  list(@Query() q: ReturnListQueryDto, @CurrentUser() user: AuthUser) {
    return this.shopReturns.listForShop(user.shopId, q.status);
  }

  @Get(':id')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(ReturnDto)
  detail(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.shopReturns.detailForShop(id, user.shopId);
  }

  /** Shop mở hội thoại với người mua của yêu cầu trả hàng (để hỏi thêm thông tin trước khi duyệt/từ chối) */
  @Post(':id/chat')
  @RequirePermissions(PERMISSIONS.order.manage)
  @ApiZodOkResponse(ReturnChatDto)
  openChat(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopReturns.openChatForShop(id, user.shopId);
  }

  @Post(':id/approve')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(ApproveReturnDto)
  @ApiZodOkResponse(ReturnDto)
  approve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ApproveReturnDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopReturns.approve(id, user.shopId, dto.note);
  }

  @Post(':id/reject')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(RejectReturnDto)
  @ApiZodOkResponse(ReturnDto)
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: RejectReturnDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopReturns.reject(id, user.shopId, dto.reason);
  }

  /** UC25: shop khiếu nại yêu cầu trả hàng lên sàn (chờ sàn phân xử). */
  @Post(':id/dispute')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(ShopDisputeReturnDto)
  @ApiZodOkResponse(ReturnDto)
  shopDispute(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ShopDisputeReturnDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopReturns.shopDispute(
      id,
      user.shopId,
      dto.note,
      dto.images ?? [],
    );
  }

  @Post(':id/receive')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(ReceiveReturnDto)
  @ApiZodOkResponse(ReturnDto)
  receive(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReceiveReturnDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.shopReturns.receive(id, user.shopId, user.sub, dto.items);
  }

  /** Đơn COD: shop chuyển khoản hoàn cho người mua rồi ghi mã giao dịch. */
  @Post(':id/refunds/:refundId/mark-paid')
  @RequirePermissions(PERMISSIONS.order.updateStatus)
  @ApiZodBody(MarkRefundPaidDto)
  @ApiZodOkResponse(ReturnDto)
  markRefundPaid(
    @Param('id', ParseIntPipe) id: number,
    @Param('refundId', ParseIntPipe) refundId: number,
    @Body() dto: MarkRefundPaidDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.refunds.markRefundPaid(
      id,
      refundId,
      { kind: 'SHOP', shopId: user.shopId },
      user.sub,
      dto.reference,
      dto.note,
    );
  }
}

/** Sàn phân xử khiếu nại trả hàng (người mua khiếu nại sau khi shop từ chối, hoặc hệ thống tự chuyển khi shop quá hạn phản hồi). */
@ApiTags('manage-returns')
@Controller('manage/returns')
@UseGuards(AdminManagementGuard)
export class ManageReturnsController {
  constructor(
    private readonly disputes: ReturnDisputeService,
    private readonly refunds: ReturnRefundService,
  ) {}

  @Get()
  list(@Query() q: ReturnListQueryDto) {
    return this.disputes.listForAdmin(q.status);
  }

  @Get(':id')
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.disputes.detailForAdmin(id);
  }

  /** Hồ sơ phân xử đầy đủ (trang chi tiết khiếu nại) */
  @Get(':id/case')
  @ApiZodOkResponse(ReturnCaseDto)
  caseFile(@Param('id', ParseIntPipe) id: number) {
    return this.disputes.caseForAdmin(id);
  }

  /** AI tóm tắt hồ sơ và đề xuất kết luận (chỉ tham khảo, admin vẫn tự bấm phân xử). */
  @Post(':id/ai-review')
  @ApiZodOkResponse(ReturnAiReviewDto)
  aiReview(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.disputes.aiReviewForAdmin(id, admin.sub);
  }

  @Post(':id/resolve')
  @ApiZodBody(ResolveDisputeDto)
  resolve(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResolveDisputeDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.disputes.resolveDispute(id, dto.decision, admin.sub, dto.note);
  }

  /** Đơn VNPAY: sàn hoàn qua cổng thanh toán rồi ghi mã hoàn. */
  @Post(':id/refunds/:refundId/mark-paid')
  @ApiZodBody(MarkRefundPaidDto)
  @ApiZodOkResponse(ReturnDto)
  markRefundPaid(
    @Param('id', ParseIntPipe) id: number,
    @Param('refundId', ParseIntPipe) refundId: number,
    @Body() dto: MarkRefundPaidDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return this.refunds.markRefundPaid(
      id,
      refundId,
      { kind: 'ADMIN' },
      admin.sub,
      dto.reference,
      dto.note,
    );
  }
}
