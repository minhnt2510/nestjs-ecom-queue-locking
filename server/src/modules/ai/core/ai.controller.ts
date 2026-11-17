import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../../common/constants/role.constants.js';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../../core/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { AiRateLimit } from '../../../core/guards/ai-rate-limit.guard.js';
import { AiService } from './ai.service.js';
import {
  ChatReplyResponseDto,
  GenerateChatReplyDto,
  GenerateProductContentDto,
  GenerateShopDescriptionDto,
  PriceSuggestionResponseDto,
  ProductContentResponseDto,
  SearchIntentDto,
  SearchIntentResponseDto,
  ShopDescriptionResponseDto,
  ShoppingAssistantDto,
  ShoppingAssistantResponseDto,
  SuggestPriceDto,
} from './dto/ai.dto.js';
import { ShoppingAssistantService } from './shopping-assistant.service.js';
import { SearchIntentService } from './search-intent.service.js';

@ApiTags('ai')
@ApiBearerAuth()
@AiRateLimit()
@Controller('ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly shopping: ShoppingAssistantService,
    private readonly searchIntentService: SearchIntentService,
  ) {}

  @Post('shopping-assistant')
  @IsPublic()
  @ApiOperation({
    summary: 'AI Shopping Concierge: Trợ lý mua sắm thông minh cho khách hàng',
  })
  @ZodSerializerDto(ShoppingAssistantResponseDto)
  shoppingAssistant(
    @Body() dto: ShoppingAssistantDto,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.shopping.shoppingAssistant(user?.sub ?? null, dto);
  }

  @Post('search-intent')
  @IsPublic()
  @HttpCode(200)
  @ApiOperation({
    summary:
      'Tìm kiếm nâng cao: AI tách câu tự nhiên thành bộ lọc (từ khóa, danh mục, khoảng giá)',
  })
  @ZodSerializerDto(SearchIntentResponseDto)
  searchIntent(@Body() dto: SearchIntentDto) {
    return this.searchIntentService.parseSearchQuery(dto.query);
  }

  @Post('generate-product-content')
  @ApiOperation({
    summary: 'AI sinh tiêu đề, mô tả và tags chuẩn SEO cho sản phẩm',
  })
  @RequirePermissions(PERMISSIONS.product.create)
  @ZodSerializerDto(ProductContentResponseDto)
  generateProductContent(
    @CurrentUser() user: AuthUser,
    @Body() dto: GenerateProductContentDto,
  ) {
    return this.aiService.generateProductContent(user.sub, dto);
  }

  @Post('suggest-price')
  @ApiOperation({ summary: 'AI phân tích thị trường và gợi ý giá bán tối ưu' })
  @RequirePermissions(PERMISSIONS.product.create)
  @ZodSerializerDto(PriceSuggestionResponseDto)
  suggestPrice(@CurrentUser() user: AuthUser, @Body() dto: SuggestPriceDto) {
    return this.aiService.suggestPrice(user.sub, dto);
  }

  @Post('generate-chat-reply')
  @ApiOperation({
    summary: 'AI tự động soạn câu trả lời khách hàng dựa trên tồn kho',
  })
  @ZodSerializerDto(ChatReplyResponseDto)
  generateChatReply(
    @CurrentUser() user: AuthUser,
    @Body() dto: GenerateChatReplyDto,
  ) {
    return this.aiService.generateChatReply(user.sub, user.shopId, dto);
  }

  @Post('generate-shop-description')
  @ApiOperation({
    summary: 'AI tạo thông điệp thương hiệu và giới thiệu gian hàng',
  })
  @ZodSerializerDto(ShopDescriptionResponseDto)
  generateShopDescription(
    @CurrentUser() user: AuthUser,
    @Body() dto: GenerateShopDescriptionDto,
  ) {
    return this.aiService.generateShopDescription(user.sub, dto);
  }
}
