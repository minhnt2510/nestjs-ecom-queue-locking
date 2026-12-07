import { Body, Controller, Get, HttpCode, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../core/decorators/current-user.decorator.js';
import { IsPublic } from '../../../core/decorators/is-public.decorator.js';
import type { AuthUser } from '../../../core/guards/auth.guard.js';
import { AiRateLimit } from '../../../core/guards/ai-rate-limit.guard.js';
import {
  AskProductDto,
  CompareProductsDto,
  RecommendationsDto,
  SemanticSearchDto,
  SizeAdviceDto,
  VisualSearchDto,
} from './product-ai.dto.js';
import { ProductAiService } from './product-ai.service.js';

/** AI trên trang sản phẩm và khi duyệt hàng (công khai, không cần đăng nhập). */
@ApiTags('ai - người mua')
@Controller('ai')
export class ProductAiController {
  constructor(private readonly ai: ProductAiService) {}

  @Get('products/:id/review-insights')
  @IsPublic()
  @ApiOperation({ summary: 'Khách hàng nói gì: tóm tắt đánh giá, chủ đề khen/chê, trích dẫn' })
  reviewInsights(@Param('id', ParseIntPipe) id: number) {
    return this.ai.reviewInsights(id);
  }

  @Post('products/:id/ask')
  @IsPublic()
  @AiRateLimit()
  @HttpCode(200)
  @ApiOperation({ summary: 'Hỏi AI về sản phẩm: trả lời từ mô tả, thông số, phân loại và đánh giá' })
  ask(@Param('id', ParseIntPipe) id: number, @Body() dto: AskProductDto) {
    return this.ai.ask(id, dto.question);
  }

  @Post('products/:id/size-advice')
  @IsPublic()
  @HttpCode(200)
  @ApiOperation({ summary: 'Tư vấn size theo chiều cao, cân nặng (và chiều dài bàn chân)' })
  sizeAdvice(@Param('id', ParseIntPipe) id: number, @Body() dto: SizeAdviceDto) {
    return this.ai.sizeAdvice(id, dto);
  }

  @Post('products/compare')
  @IsPublic()
  @AiRateLimit()
  @HttpCode(200)
  @ApiOperation({ summary: 'So sánh 2–3 sản phẩm, kèm lời khuyên nên chọn cái nào' })
  compare(@Body() dto: CompareProductsDto) {
    return this.ai.compare(dto.ids);
  }

  @Post('recommendations')
  @IsPublic()
  @HttpCode(200)
  @ApiOperation({ summary: 'Gợi ý theo sản phẩm vừa xem (khách chưa đăng nhập)' })
  recommendations(@Body() dto: RecommendationsDto) {
    return this.ai.recommendations(null, dto.recentIds, dto.limit);
  }

  @Get('semantic-search')
  @IsPublic()
  @ApiOperation({ summary: 'Tìm kiếm theo ngữ nghĩa (vector TF-IDF), trả về id sản phẩm theo độ liên quan' })
  semanticSearch(@Query() dto: SemanticSearchDto) {
    return this.ai.semanticSearch(dto.q, dto.limit);
  }

  @Post('visual-search')
  @IsPublic()
  @AiRateLimit()
  @HttpCode(200)
  @ApiOperation({ summary: 'Tìm sản phẩm bằng ảnh: độ giống màu sắc/bố cục, kết hợp nhận diện ảnh nếu có AI vision' })
  visualSearch(@Body() dto: VisualSearchDto) {
    return this.ai.visualSearch(dto.imageBase64, dto.hint);
  }
}

/** Gợi ý cá nhân hóa cho người mua đã đăng nhập: thêm lịch sử mua và danh sách yêu thích. */
@ApiTags('ai - người mua')
@ApiBearerAuth()
@Controller('buyer/ai')
export class BuyerAiController {
  constructor(private readonly ai: ProductAiService) {}

  @Post('recommendations')
  @HttpCode(200)
  @ApiOperation({ summary: 'Gợi ý cho bạn: dựa trên đơn đã mua, sản phẩm yêu thích và vừa xem' })
  recommendations(@Body() dto: RecommendationsDto, @CurrentUser() user: AuthUser) {
    return this.ai.recommendations(user.sub, dto.recentIds, dto.limit);
  }
}
