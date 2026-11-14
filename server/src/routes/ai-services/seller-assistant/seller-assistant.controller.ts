import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../../shared/constants/role.constants.js';
import { CurrentUser } from '../../../shared/decorators/current-user.decorator.js';
import { RequirePermissions } from '../../../shared/decorators/require-permissions.decorator.js';
import { AiRateLimit } from '../../../shared/guards/ai-rate-limit.guard.js';
import type { AuthUser } from '../../../shared/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../shared/swagger/api-zod.decorators.js';
import {
  AssistantChatDto,
  AssistantChatResponseDto,
  AssistantDigestResponseDto,
  AssistantSamplesResponseDto,
} from './dto/seller-assistant.dto.js';
import { SellerAssistantService } from './seller-assistant.service.js';

/** Trợ lý AI cho người bán: chỉ đọc dữ liệu của chính shop, không thực hiện thao tác. */
@ApiTags('seller assistant')
@Controller('seller/assistant')
export class SellerAssistantController {
  constructor(private readonly assistant: SellerAssistantService) {}

  @Post('chat')
  @HttpCode(200)
  @AiRateLimit()
  @RequirePermissions(PERMISSIONS.analytics.read)
  @ApiZodBody(AssistantChatDto)
  @ApiZodOkResponse(AssistantChatResponseDto)
  @ZodSerializerDto(AssistantChatResponseDto)
  chat(@Body() dto: AssistantChatDto, @CurrentUser() user: AuthUser) {
    return this.assistant.chat(user.shopId, dto);
  }

  @Get('samples')
  @RequirePermissions(PERMISSIONS.analytics.read)
  @ApiZodOkResponse(AssistantSamplesResponseDto)
  @ZodSerializerDto(AssistantSamplesResponseDto)
  samples() {
    return this.assistant.samples();
  }

  /** Gợi ý hôm nay: việc cần ưu tiên (theo luật) + nhận định ngắn do AI viết */
  @Get('digest')
  @RequirePermissions(PERMISSIONS.analytics.read)
  @ApiZodOkResponse(AssistantDigestResponseDto)
  @ZodSerializerDto(AssistantDigestResponseDto)
  digest(@CurrentUser() user: AuthUser) {
    return this.assistant.digest(user.shopId);
  }
}
