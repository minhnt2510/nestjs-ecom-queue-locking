import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

// Legacy engine names are accepted for old clients, but all requests use CKey.
export const AiEngineEnum = z
  .enum(['ckey', 'groq', 'openai', 'gemini'])
  .default('ckey');

export const GenerateProductContentSchema = z
  .object({
    keywords: z.string().min(2, 'Keywords must be at least 2 characters'),
    category: z.string().optional(),
    targetPrice: z.number().positive().optional(),
    tone: z
      .enum(['professional', 'casual', 'luxury', 'trendy'])
      .default('professional'),
    engine: AiEngineEnum.optional(),
  })
  .strict();
export class GenerateProductContentDto extends createZodDto(
  GenerateProductContentSchema,
) {}

export const SuggestPriceSchema = z
  .object({
    productName: z.string().min(2),
    categoryId: z.number().int().positive().optional(),
    costPrice: z.number().positive().optional(),
    targetMargin: z.number().min(5).max(80).optional(),
    engine: AiEngineEnum.optional(),
  })
  .strict();
export class SuggestPriceDto extends createZodDto(SuggestPriceSchema) {}

export const GenerateChatReplySchema = z
  .object({
    customerMessage: z.string().min(1),
    conversationContext: z.string().optional(),
    productId: z.number().int().positive().optional(),
    tone: z.enum(['friendly', 'formal', 'enthusiastic']).default('friendly'),
    engine: AiEngineEnum.optional(),
  })
  .strict();
export class GenerateChatReplyDto extends createZodDto(
  GenerateChatReplySchema,
) {}

export const GenerateShopDescriptionSchema = z
  .object({
    shopName: z.string().min(2),
    categories: z.array(z.string()).min(1),
    style: z.string().optional(),
    usp: z.string().optional(),
    engine: AiEngineEnum.optional(),
  })
  .strict();
export class GenerateShopDescriptionDto extends createZodDto(
  GenerateShopDescriptionSchema,
) {}

export const ProductContentResponseSchema = z.object({
  title: z.string(),
  shortDescription: z.string(),
  description: z.string(),
  suggestedTags: z.array(z.string()),
  highlights: z.array(z.string()),
  modelUsed: z.string(),
});
export class ProductContentResponseDto extends createZodDto(
  ProductContentResponseSchema,
) {}

export const PriceSuggestionResponseSchema = z.object({
  recommendedPrice: z.number(),
  virtualPrice: z.number(),
  minMarketPrice: z.number().nullable(),
  maxMarketPrice: z.number().nullable(),
  avgMarketPrice: z.number().nullable(),
  profitMarginPercent: z.number().nullable(),
  reasoning: z.string(),
  pricingStrategy: z.string(),
  modelUsed: z.string(),
});
export class PriceSuggestionResponseDto extends createZodDto(
  PriceSuggestionResponseSchema,
) {}

export const ChatReplyResponseSchema = z.object({
  suggestedReply: z.string(),
  stockStatus: z.string().nullable(),
  suggestVoucher: z.boolean(),
  modelUsed: z.string(),
});
export class ChatReplyResponseDto extends createZodDto(
  ChatReplyResponseSchema,
) {}

export const ShopDescriptionResponseSchema = z.object({
  shopDescription: z.string(),
  tagline: z.string(),
  suggestedPolicies: z.array(z.string()),
  modelUsed: z.string(),
});
export class ShopDescriptionResponseDto extends createZodDto(
  ShopDescriptionResponseSchema,
) {}

// ─── BUYER CONCIERGE DTOs ──────────────────────────

export const ShoppingAssistantSchema = z
  .object({
    message: z.string().default(''),
    imageBase64: z.string().optional(),
    imageName: z.string().optional(),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant']),
          content: z.string(),
        }),
      )
      .optional(),
    currentProductId: z.number().int().positive().optional(),
    engine: AiEngineEnum.optional(),
    style: z.enum(['helpful', 'humorous', 'concise']).default('helpful'),
  })
  .strict();
export class ShoppingAssistantDto extends createZodDto(
  ShoppingAssistantSchema,
) {}

export const ShoppingAssistantResponseSchema = z.object({
  reply: z.string(),
  suggestedProducts: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      price: z.number(),
      image: z.string().nullable(),
      rating: z.number().optional(),
    }),
  ),
  suggestedVouchers: z.array(
    z.object({
      code: z.string(),
      discount: z.string(),
      description: z.string(),
    }),
  ),
  modelUsed: z.string(),
});
export class ShoppingAssistantResponseDto extends createZodDto(
  ShoppingAssistantResponseSchema,
) {}

// ─── AI ADVANCED SEARCH ─────────────────────────────────────────────

export const SearchIntentSchema = z
  .object({
    query: z.string().trim().min(2).max(300),
  })
  .strict();
export class SearchIntentDto extends createZodDto(SearchIntentSchema) {}

/** Câu tìm kiếm tự nhiên được tách thành bộ lọc của trang sản phẩm (từ khóa, danh mục có thật, khoảng giá). */
export const SearchIntentResponseSchema = z.object({
  keyword: z.string().nullable(),
  keywords: z.array(z.string()),
  categoryId: z.number().nullable(),
  categoryName: z.string().nullable(),
  brandId: z.number().nullable(),
  brandName: z.string().nullable(),
  minPrice: z.number().nullable(),
  maxPrice: z.number().nullable(),
  sortBy: z.enum(['price', 'createdAt']).nullable(),
  order: z.enum(['asc', 'desc']).nullable(),
  usedAi: z.boolean(),
  /** `keywords` là các loại sản phẩm thay thế nhau: khớp bất kỳ loại nào (tham số anyKeyword). */
  matchAny: z.boolean(),
});
export class SearchIntentResponseDto extends createZodDto(
  SearchIntentResponseSchema,
) {}
