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

// ─── Trợ lý người mua đã đăng nhập: thêm tra cứu đơn, trả hàng, chính sách ───
export interface BuyerAssistantResult extends ShoppingAssistantResult {
  tool: string;
  links: Array<{ label: string; to: string }>;
  /** Hành động đề xuất (thêm giỏ, lưu mã, so sánh) — máy chủ cũ không trả thì undefined */
  actions?: Array<Record<string, unknown> & { type: string }>;
}

export function askBuyerAssistant(body: Omit<ShoppingAssistantBody, "engine" | "currentProductId">) {
  return axios.post<BuyerAssistantResult>("/buyer/assistant/chat", body);
}

// ─── Tìm kiếm nâng cao bằng AI ───
export interface SearchIntentResult {
  keyword: string | null;
  keywords: string[];
  categoryId: number | null;
  categoryName: string | null;
  /** Thương hiệu có thật nêu trong câu (máy chủ cũ không trả thì là undefined). */
  brandId?: number | null;
  brandName?: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  sortBy: "price" | "createdAt" | null;
  order: "asc" | "desc" | null;
  usedAi: boolean;
  /** `keywords` là các loại thay thế nhau (khớp bất kỳ loại nào). Máy chủ cũ không trả thì là undefined. */
  matchAny?: boolean;
}

export function parseSearchIntent(query: string) {
  return axios.post<SearchIntentResult>("/ai/search-intent", { query });
}
