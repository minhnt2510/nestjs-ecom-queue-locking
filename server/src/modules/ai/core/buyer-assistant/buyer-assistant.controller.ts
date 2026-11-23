import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { CurrentUser } from '../../../../core/decorators/current-user.decorator.js';
import { AiRateLimit } from '../../../../core/guards/ai-rate-limit.guard.js';
import type { AuthUser } from '../../../../core/guards/auth.guard.js';
import {
  ApiZodBody,
  ApiZodOkResponse,
} from '../../../../core/swagger/api-zod.decorators.js';
import {
  BuyerAssistantChatDto,
  BuyerAssistantChatResponseDto,
} from './dto/buyer-assistant.dto.js';
import { BuyerAssistantService } from './buyer-assistant.service.js';

/**
 * Trợ lý AI cho người mua đã đăng nhập: tư vấn sản phẩm + tra cứu đơn, trả hàng của chính mình, chính sách sàn.
 * Chỉ đọc dữ liệu. Khách chưa đăng nhập dùng trợ lý mua sắm công khai (POST /ai/shopping-assistant).
 */
@ApiTags('buyer assistant')
@Controller('buyer/assistant')
export class BuyerAssistantController {
  constructor(private readonly assistant: BuyerAssistantService) {}

  @Post('chat')
  @HttpCode(200)
  @AiRateLimit()
  @ApiZodBody(BuyerAssistantChatDto)
  @ApiZodOkResponse(BuyerAssistantChatResponseDto)
  @ZodSerializerDto(BuyerAssistantChatResponseDto)
  chat(@Body() dto: BuyerAssistantChatDto, @CurrentUser() user: AuthUser) {
    return this.assistant.chat(user.sub, dto);
  }
}
