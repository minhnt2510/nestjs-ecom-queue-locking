import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ZodSerializerDto } from 'nestjs-zod';
import { PERMISSIONS } from '../../shared/constants/role.constants.js';
import { CurrentUser } from '../../shared/decorators/current-user.decorator.js';
import { IsPublic } from '../../shared/decorators/is-public.decorator.js';
import { RequirePermissions } from '../../shared/decorators/require-permissions.decorator.js';
import type { AuthUser } from '../../shared/guards/auth.guard.js';
import { AiService } from './ai.service.js';
import {
  BusinessInsightsResponseDto,
  ChatReplyResponseDto,
  GenerateChatReplyDto,
  GenerateProductContentDto,
  GenerateShopDescriptionDto,
  OptimizeCartDto,
  OptimizeCartResponseDto,
  PriceSuggestionResponseDto,
  ProductContentResponseDto,
  ShopDescriptionResponseDto,
  ShoppingAssistantDto,
  ShoppingAssistantResponseDto,
  SuggestPriceDto,
  BuyerNegotiateSuggestDto,
  BuyerNegotiateSuggestResponseDto,
  SellerNegotiateAnalyzeDto,
  SellerNegotiateAnalyzeResponseDto,
} from './dto/ai.dto.js';

@ApiTags('ai')
@ApiBearerAuth()
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('shopping-assistant')
  @IsPublic()
  @ApiOperation({ summary: 'AI Shopping Concierge: Trợ lý mua sắm thông minh cho khách hàng' })
  @ZodSerializerDto(ShoppingAssistantResponseDto)
  shoppingAssistant(
    @Body() dto: ShoppingAssistantDto,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.aiService.shoppingAssistant(user?.sub ?? null, dto);
  }

  @Post('optimize-cart')
  @ApiOperation({ summary: 'AI Thẩm định & Tối ưu hóa giỏ hàng' })
  @ZodSerializerDto(OptimizeCartResponseDto)
  optimizeCart(
    @CurrentUser() user: AuthUser,
    @Body() dto: OptimizeCartDto,
  ) {
    return this.aiService.optimizeCart(user.sub, dto);
  }

  @Post('generate-product-content')
  @ApiOperation({ summary: 'AI sinh tiêu đề, mô tả và tags chuẩn SEO cho sản phẩm' })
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
  suggestPrice(
    @CurrentUser() user: AuthUser,
    @Body() dto: SuggestPriceDto,
  ) {
    return this.aiService.suggestPrice(user.sub, dto);
  }

  @Post('generate-chat-reply')
  @ApiOperation({ summary: 'AI tự động soạn câu trả lời khách hàng dựa trên tồn kho' })
  @ZodSerializerDto(ChatReplyResponseDto)
  generateChatReply(
    @CurrentUser() user: AuthUser,
    @Body() dto: GenerateChatReplyDto,
  ) {
    return this.aiService.generateChatReply(user.sub, user.shopId, dto);
  }

  @Get('business-insights')
  @ApiOperation({ summary: 'AI Business Health Monitor: Đánh giá sức khỏe và gợi ý kinh doanh' })
  @RequirePermissions(PERMISSIONS.analytics.read)
  @ZodSerializerDto(BusinessInsightsResponseDto)
  getBusinessInsights(@CurrentUser() user: AuthUser) {
    return this.aiService.getBusinessInsights(user.sub, user.shopId);
  }

  @Post('generate-shop-description')
  @ApiOperation({ summary: 'AI tạo thông điệp thương hiệu và giới thiệu gian hàng' })
  @ZodSerializerDto(ShopDescriptionResponseDto)
  generateShopDescription(
    @CurrentUser() user: AuthUser,
    @Body() dto: GenerateShopDescriptionDto,
  ) {
    return this.aiService.generateShopDescription(user.sub, dto);
  }

  @Post('negotiate/buyer-suggest')
  @IsPublic()
  @ApiOperation({ summary: 'AI Smart Negotiation: Đề xuất mức giá và soạn tin nhắn mặc cả cho người mua' })
  @ZodSerializerDto(BuyerNegotiateSuggestResponseDto)
  suggestBuyerNegotiation(
    @Body() dto: BuyerNegotiateSuggestDto,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.aiService.suggestBuyerNegotiation(dto, user?.sub);
  }

  @Post('negotiate/seller-analyze')
  @IsPublic()
  @ApiOperation({ summary: 'AI Seller Deal Advisor: Phân tích lời mặc cả và đề xuất phản hồi cho người bán' })
  @ZodSerializerDto(SellerNegotiateAnalyzeResponseDto)
  analyzeSellerNegotiation(
    @Body() dto: SellerNegotiateAnalyzeDto,
    @CurrentUser() user?: AuthUser,
  ) {
    return this.aiService.analyzeSellerNegotiation(dto, user?.sub);
  }
}
