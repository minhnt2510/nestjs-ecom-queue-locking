import axios from "axios";

// ─── Engine Selection ────────────────────────────────────────────────
export type AiEngine = "ckey";

// ─── Request Types ──────────────────────────────────────────────────

export interface GenerateProductContentBody {
  keywords: string;
  category?: string;
  targetPrice?: number;
  tone?: string;
  engine?: AiEngine;
}

export interface SuggestPriceBody {
  productName: string;
  categoryId?: number;
  costPrice?: number;
  targetMargin?: number;
  engine?: AiEngine;
}

export interface GenerateChatReplyBody {
  customerMessage: string;
  conversationContext?: string;
  productId?: number;
  tone?: string;
  engine?: AiEngine;
}

export interface GenerateShopDescriptionBody {
  shopName: string;
  categories: string[];
  style?: string;
  usp?: string;
  engine?: AiEngine;
}

export interface ShoppingAssistantBody {
  message?: string;
  imageBase64?: string;
  imageName?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  currentProductId?: number;
  engine?: AiEngine;
  style?: "helpful" | "humorous" | "concise";
}

export interface OptimizeCartBody {
  cartItemIds?: number[];
  engine?: AiEngine;
  persona?: "smart_saver" | "roast_my_cart";
}

// ─── Response Types ─────────────────────────────────────────────────

export interface ProductContentResult {
  title: string;
  shortDescription: string;
  description: string;
  suggestedTags: string[];
  tags: string[];
  highlights: string[];
  modelUsed: string;
}

export interface PriceSuggestionResult {
  recommendedPrice: number;
  virtualPrice: number;
  minMarketPrice: number | null;
  maxMarketPrice: number | null;
  avgMarketPrice: number | null;
  marketRange: { min: number; max: number };
  profitMarginPercent: number | null;
  reasoning: string;
  pricingStrategy: string;
  modelUsed: string;
}

export interface ChatReplyResult {
  suggestedReply: string;
  stockStatus: string | null;
  suggestVoucher: boolean;
  modelUsed: string;
}

export interface BusinessInsightsFindingItem {
  title: string;
  detail: string;
  priority: "HIGH" | "MEDIUM" | "LOW" | "high" | "medium" | "low";
}

export interface BusinessInsightsFinding {
  priority: "HIGH" | "MEDIUM" | "LOW";
  action: string;
  expectedImpact: string;
}

export interface BusinessInsightsResult {
  overallHealth: "EXCELLENT" | "GOOD" | "NEEDS_ATTENTION" | "CRITICAL";
  healthScore: number;
  keyFindings: string[];
  findings: BusinessInsightsFindingItem[];
  actionableRecommendations: BusinessInsightsFinding[];
  recommendations: string[];
  modelUsed: string;
}

export interface ShopDescriptionResult {
  shopDescription: string;
  description: string;
  tagline: string;
  suggestedPolicies: string[];
  policies: string[];
  modelUsed: string;
}

export interface ShoppingAssistantProduct {
  id: number;
  name: string;
  price: number;
  image: string | null;
}

export interface ShoppingAssistantVoucher {
  code: string;
  discount: string;
  description: string;
}

export interface ShoppingAssistantResult {
  reply: string;
  suggestedProducts: ShoppingAssistantProduct[];
  suggestedVouchers: ShoppingAssistantVoucher[];
  modelUsed: string;
}

export interface OptimizeCartVoucher {
  code: string;
  title: string;
  discount: string;
  minOrder?: number;
}

export interface OptimizeCartResult {
  dealScore: number;
  summary: string;
  savingsTips: string[];
  recommendedVouchers: OptimizeCartVoucher[];
  roastComment?: string;
  modelUsed: string;
}

// ─── API Functions ──────────────────────────────────────────────────

export async function generateProductContent(body: GenerateProductContentBody) {
  const res = await axios.post<ProductContentResult>(
    "/ai/generate-product-content",
    body,
  );
  res.data.tags = res.data.tags || res.data.suggestedTags || [];
  return res;
}

export async function suggestPrice(body: SuggestPriceBody) {
  const res = await axios.post<PriceSuggestionResult>(
    "/ai/suggest-price",
    body,
  );
  res.data.marketRange = res.data.marketRange || {
    min: res.data.minMarketPrice ?? 0,
    max: res.data.maxMarketPrice ?? 0,
  };
  return res;
}

export function generateChatReply(body: GenerateChatReplyBody) {
  return axios.post<ChatReplyResult>("/ai/generate-chat-reply", body);
}

export async function getBusinessInsights() {
  const res = await axios.get<BusinessInsightsResult>("/ai/business-insights");
  res.data.findings =
    res.data.findings ||
    (res.data.keyFindings || []).map((f) => ({
      title: f,
      detail: f,
      priority: "medium",
    }));
  res.data.recommendations =
    res.data.recommendations ||
    (res.data.actionableRecommendations || []).map(
      (r) => `${r.action} (${r.expectedImpact})`,
    );
  return res;
}

export async function generateShopDescription(
  body: GenerateShopDescriptionBody,
) {
  const res = await axios.post<ShopDescriptionResult>(
    "/ai/generate-shop-description",
    body,
  );
  res.data.description = res.data.description || res.data.shopDescription || "";
  res.data.policies = res.data.policies || res.data.suggestedPolicies || [];
  return res;
}

export function askShoppingAssistant(body: ShoppingAssistantBody) {
  return axios.post<ShoppingAssistantResult>("/ai/shopping-assistant", body);
}

export function optimizeCart(body: OptimizeCartBody) {
  return axios.post<OptimizeCartResult>("/ai/optimize-cart", body);
}

// ─── SMART NEGOTIATION ──────────────────────────────────────────────

export interface BuyerNegotiateSuggestBody {
  productId: number;
  skuId?: number;
  desiredPrice?: number;
  tone?: "polite" | "friendly" | "fast_buyer";
  engine?: AiEngine;
}

export interface BuyerNegotiateOffer {
  tier: "safe" | "balanced" | "aggressive";
  label: string;
  targetPrice: number;
  discountPercent: number;
  winRate: number;
  reasoning: string;
}

export interface BuyerNegotiateSuggestResult {
  productName: string;
  currentPrice: number;
  stock: number;
  offers: BuyerNegotiateOffer[];
  generatedMessages: {
    polite: string;
    friendly: string;
    fast_buyer: string;
  };
  modelUsed: string;
}

export interface SellerNegotiateAnalyzeBody {
  productId: number;
  buyerOfferedPrice: number;
  buyerMessage?: string;
  engine?: AiEngine;
}

export interface SellerNegotiateAnalyzeResult {
  verdict: "ACCEPT" | "COUNTER_OFFER" | "DECLINE";
  dealScore: number;
  analysis: string;
  counterPrice?: number;
  suggestedReplies: {
    accept: string;
    counter: string;
    decline: string;
  };
  modelUsed: string;
}

export function suggestBuyerNegotiation(body: BuyerNegotiateSuggestBody) {
  return axios.post<BuyerNegotiateSuggestResult>(
    "/ai/negotiate/buyer-suggest",
    body,
  );
}

export function analyzeSellerNegotiation(body: SellerNegotiateAnalyzeBody) {
  return axios.post<SellerNegotiateAnalyzeResult>(
    "/ai/negotiate/seller-analyze",
    body,
  );
}
