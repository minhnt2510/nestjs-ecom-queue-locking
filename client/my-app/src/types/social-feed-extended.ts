export type FeedContentType =
  | 'LIVESTREAM'
  | 'SHORT_VIDEO'
  | 'KOC_REVIEW'
  | 'VOUCHER_DROP'
  | 'BRAND_POST';

export interface FeedCommentReply {
  creatorName: string;
  creatorAvatar?: string;
  content: string;
  createdAt: string;
}

export interface FeedComment {
  id: string;
  userId?: number;
  userName: string;
  userAvatar: string;
  content: string;
  createdAt: string;
  likesCount: number;
  hasLiked?: boolean;
  isVerifiedBuyer?: boolean;
  badge?: string; // e.g. "Top Fan", "Người mua tích cực"
  creatorReply?: FeedCommentReply;
}

export interface FeedPinnedProduct {
  id: number;
  skuId?: number;
  name: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  image: string;
  rating?: number;
  soldCount?: number;
  shopName: string;
  shopId: number;
  commissionRate?: number;
  categoryName?: string;
}

export interface LiveChatMessage {
  id: string;
  user: string;
  avatar?: string;
  message: string;
  badge?: string;
  time?: string;
}

export interface SocialFeedItem {
  id: string | number;
  /** Bài đăng thật của shop (bảng SellerPost): thích/theo dõi/bấm sản phẩm gọi API thật. Không có = bài mẫu minh họa. */
  backendPostId?: number;
  type: FeedContentType;
  author: {
    id: number;
    name: string;
    shopName?: string;
    handle?: string;
    avatar: string;
    isMall?: boolean;
    isVerified?: boolean;
    badgeText?: string; // e.g. "Yêu Thích+", "Mall Chính Hãng", "KOC Review"
    followersCount?: number;
    isFollowing?: boolean;
    location?: string;
  };
  content: string;
  hashtags: string[];
  mentions?: string[];
  createdAt: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  savesCount: number;
  viewsCount?: number;
  hasLiked?: boolean;
  hasSaved?: boolean;
  comments: FeedComment[];
  pinnedProduct?: FeedPinnedProduct;

  // Type-specific extras
  videoData?: {
    videoUrl: string;
    posterUrl: string;
    soundTitle: string;
    soundAuthor?: string;
    duration?: string;
  };

  liveData?: {
    isLive: boolean;
    viewersCount: number;
    liveBadgeText?: string;
    streamUrl?: string;
    liveChatMessages: LiveChatMessage[];
    specialLiveDiscount?: string;
  };

  reviewData?: {
    rating: number; // 1-5
    verifiedOrder: boolean;
    boughtProductName: string;
    photos: string[];
    fitFeedback?: string; // e.g. "Chuẩn size, cao 1m62 nặng 48kg mặc size S ôm dáng"
  };

  voucherData?: {
    code: string;
    discountTitle: string;
    minSpend: string;
    discountValue: string;
    claimedPercent: number;
    expiresAt: string;
    isClaimed?: boolean;
    badgeType: 'SÀN' | 'MALL' | 'SHOP';
    eligibleCategories?: string[];
  };

  brandData?: {
    carouselImages: string[];
    lookbookTitle: string;
    collectionSeason?: string;
    followerBonus?: string;
  };
}
