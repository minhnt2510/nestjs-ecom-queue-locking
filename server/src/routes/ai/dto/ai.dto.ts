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

export const BusinessInsightsResponseSchema = z.object({
  overallHealth: z.enum(['EXCELLENT', 'GOOD', 'NEEDS_ATTENTION', 'CRITICAL']),
  healthScore: z.number().min(0).max(100),
  keyFindings: z.array(z.string()),
  actionableRecommendations: z.array(
    z.object({
      priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
      action: z.string(),
      expectedImpact: z.string(),
    }),
  ),
  modelUsed: z.string(),
});
export class BusinessInsightsResponseDto extends createZodDto(
  BusinessInsightsResponseSchema,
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

// ─── BUYER CONCIERGE & CART OPTIMIZER DTOs ──────────────────────────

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

export const OptimizeCartSchema = z
  .object({
    cartItemIds: z.array(z.number().int().positive()).optional(),
    engine: AiEngineEnum.optional(),
    persona: z.enum(['smart_saver', 'roast_my_cart']).default('smart_saver'),
  })
  .strict();
export class OptimizeCartDto extends createZodDto(OptimizeCartSchema) {}

export const OptimizeCartResponseSchema = z.object({
  dealScore: z.number().min(0).max(100),
  summary: z.string(),
  savingsTips: z.array(z.string()),
  recommendedVouchers: z.array(
    z.object({
      code: z.string(),
      title: z.string(),
      discount: z.string(),
      minOrder: z.number().optional(),
    }),
  ),
  roastComment: z.string().optional(),
  modelUsed: z.string(),
});
export class OptimizeCartResponseDto extends createZodDto(
  OptimizeCartResponseSchema,
) {}

// ─── SMART NEGOTIATION DTOs ──────────────────────────────────────────

export const BuyerNegotiateSuggestSchema = z
  .object({
    productId: z.number().int().positive(),
    skuId: z.number().int().positive().optional(),
    desiredPrice: z.number().positive().optional(),
    tone: z.enum(['polite', 'friendly', 'fast_buyer']).default('polite'),
    engine: AiEngineEnum.optional(),
  })
  .strict();
export class BuyerNegotiateSuggestDto extends createZodDto(
  BuyerNegotiateSuggestSchema,
) {}

export const BuyerNegotiateOfferSchema = z.object({
  tier: z.enum(['safe', 'balanced', 'aggressive']),
  label: z.string(),
  targetPrice: z.number(),
  discountPercent: z.number(),
  winRate: z.number(),
  reasoning: z.string(),
});

export const BuyerNegotiateSuggestResponseSchema = z.object({
  productName: z.string(),
  currentPrice: z.number(),
  stock: z.number(),
  offers: z.array(BuyerNegotiateOfferSchema),
  generatedMessages: z.object({
    polite: z.string(),
    friendly: z.string(),
    fast_buyer: z.string(),
  }),
  modelUsed: z.string(),
});
export class BuyerNegotiateSuggestResponseDto extends createZodDto(
  BuyerNegotiateSuggestResponseSchema,
) {}

export const SellerNegotiateAnalyzeSchema = z
  .object({
    productId: z.number().int().positive(),
    buyerOfferedPrice: z.number().positive(),
    buyerMessage: z.string().optional(),
    engine: AiEngineEnum.optional(),
  })
  .strict();
export class SellerNegotiateAnalyzeDto extends createZodDto(
  SellerNegotiateAnalyzeSchema,
) {}

export const SellerNegotiateAnalyzeResponseSchema = z.object({
  verdict: z.enum(['ACCEPT', 'COUNTER_OFFER', 'DECLINE']),
  dealScore: z.number().min(0).max(100),
  analysis: z.string(),
  counterPrice: z.number().optional(),
  suggestedReplies: z.object({
    accept: z.string(),
    counter: z.string(),
    decline: z.string(),
  }),
  modelUsed: z.string(),
});
export class SellerNegotiateAnalyzeResponseDto extends createZodDto(
  SellerNegotiateAnalyzeResponseSchema,
) {}
