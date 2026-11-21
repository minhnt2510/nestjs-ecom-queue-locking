import axios from 'axios';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** Bài đăng của shop (v2: không còn loại bài, ghim, hẹn giờ; nhiều sản phẩm qua productIds). */
export interface SellerPostItem {
  id: number;
  sellerId: number;
  content: string;
  images: string[];
  productIds: number[];
  products: Array<{ id: number; name: string; price: number; image: string | null }>;
  likesCount: number;
  commentsCount?: number;
  liked?: boolean;
  deletedAt: string | null;
  createdAt: string;
  seller: {
    id: number;
    name: string;
    avatar: string | null;
    shop: { name: string; logo: string | null; banner: string | null } | null;
    _count?: { followers: number };
  };
  isFollowing?: boolean;
}

export interface FeedResponse {
  data: SellerPostItem[];
  nextCursor: number | null;
  hasMore: boolean;
  isFollowingEmpty?: boolean;
}

export interface FollowResponse {
  following: boolean;
  followersCount: number;
}

export interface ExploreSellerItem {
  id: number;
  name: string;
  avatar: string | null;
  shop: {
    name: string;
    logo: string | null;
    banner: string | null;
    description: string | null;
  } | null;
  _count: { followers: number; products: number };
  isFollowing: boolean;
}

export interface CreateSellerPostBody {
  content: string;
  images?: string[];
  productIds?: number[];
}

export interface UpdateSellerPostBody {
  content?: string;
  images?: string[];
  productIds?: number[];
}

// ── API Functions ────────────────────────────────────────────────────────────

export interface PostCommentItem {
  id: number;
  postId: number;
  content: string;
  createdAt: string;
  user: { id: number; name: string; avatar: string | null };
  isAuthor: boolean;
  isBuyer: boolean;
}

export interface PostCommentPage {
  data: PostCommentItem[];
  total: number;
  nextCursor: number | null;
}

export const socialFeedApi = {
  getComments: async (postId: number, cursor?: number) => {
    const { data } = await axios.get<PostCommentPage>(`/posts/${postId}/comments`, {
      params: cursor ? { cursor } : undefined,
    });
    return data;
  },

  addComment: async (postId: number, content: string) => {
    const { data } = await axios.post<PostCommentItem>(`/posts/${postId}/comments`, { content });
    return data;
  },

  deleteComment: async (postId: number, commentId: number) => {
    const { data } = await axios.delete<{ success: boolean }>(`/posts/${postId}/comments/${commentId}`);
    return data;
  },

  getFeed: async (
    tab: 'FOR_YOU' | 'FOLLOWING' = 'FOR_YOU',
    cursor?: number,
    limit = 20,
  ): Promise<FeedResponse> => {
    const params: Record<string, any> = { tab, limit };
    if (cursor) params.cursor = cursor;
    const { data } = await axios.get<FeedResponse>('/feed', { params });
    return data;
  },

  follow: async (sellerId: number): Promise<FollowResponse> => {
    const { data } = await axios.post<FollowResponse>(`/sellers/${sellerId}/follow`);
    return data;
  },

  unfollow: async (sellerId: number): Promise<FollowResponse> => {
    const { data } = await axios.delete<FollowResponse>(`/sellers/${sellerId}/follow`);
    return data;
  },

  getFollowStatus: async (sellerId: number): Promise<FollowResponse> => {
    const { data } = await axios.get<FollowResponse>(`/sellers/${sellerId}/follow-status`);
    return data;
  },

  getMyFollowing: async (): Promise<ExploreSellerItem[]> => {
    const { data } = await axios.get<ExploreSellerItem[]>('/me/following');
    return data;
  },

  getExploreSellers: async (keyword?: string): Promise<ExploreSellerItem[]> => {
    const params = keyword ? { keyword } : {};
    const { data } = await axios.get<ExploreSellerItem[]>('/sellers/explore', { params });
    return data;
  },

  getFeaturedSocialSellers: async (userId?: number): Promise<ExploreSellerItem[]> => {
    const params = userId ? { userId } : {};
    const { data } = await axios.get<ExploreSellerItem[]>('/sellers/featured-social', { params });
    return data;
  },

  getSellerPosts: async (sellerId: number, page = 1, limit = 10, userId?: number) => {
    const params: Record<string, any> = { page, limit };
    if (userId) params.userId = userId;
    const { data } = await axios.get<{
      data: SellerPostItem[];
      total: number;
      page: number;
      limit: number;
    }>(`/sellers/${sellerId}/posts`, { params });
    return data;
  },

  getMyPosts: async (page = 1, limit = 10) => {
    const { data } = await axios.get<{
      data: SellerPostItem[];
      total: number;
      page: number;
      limit: number;
    }>('/seller/posts', { params: { page, limit } });
    return data;
  },

  createPost: async (body: CreateSellerPostBody) => {
    const { data } = await axios.post<SellerPostItem>('/seller/posts', body);
    return data;
  },

  updatePost: async (postId: number, body: UpdateSellerPostBody) => {
    const { data } = await axios.put<SellerPostItem>(`/seller/posts/${postId}`, body);
    return data;
  },

  likePost: async (postId: number) => {
    const { data } = await axios.post<{ id: number; likesCount: number; liked: boolean }>(`/posts/${postId}/like`);
    return data;
  },

  deletePost: async (postId: number) => {
    const { data } = await axios.delete<{ success: boolean }>(`/seller/posts/${postId}`);
    return data;
  },
};

// ── React Query Hooks ────────────────────────────────────────────────────────

export function useSocialFeed(
  tab: 'FOR_YOU' | 'FOLLOWING' = 'FOR_YOU',
  cursor?: number,
  limit = 20,
  enabled = true,
) {
  return useQuery({
    queryKey: ['social-feed', tab, cursor, limit],
    queryFn: () => socialFeedApi.getFeed(tab, cursor, limit),
    enabled,
    staleTime: 1000 * 30, // 30s
  });
}

export function useMyFollowing(enabled = true) {
  return useQuery({
    queryKey: ['my-following'],
    queryFn: () => socialFeedApi.getMyFollowing(),
    enabled,
  });
}

export function useFollowStatus(sellerId: number, enabled = true) {
  return useQuery({
    queryKey: ['follow-status', sellerId],
    queryFn: () => socialFeedApi.getFollowStatus(sellerId),
    enabled: enabled && !!sellerId,
  });
}

export function useExploreSellers(keyword?: string, enabled = true) {
  return useQuery({
    queryKey: ['explore-sellers', keyword],
    queryFn: () => socialFeedApi.getExploreSellers(keyword),
    enabled,
  });
}

export function useFeaturedSocialSellers(userId?: number) {
  return useQuery({
    queryKey: ['featured-social-sellers', userId],
    queryFn: () => socialFeedApi.getFeaturedSocialSellers(userId),
  });
}

export function useSellerPosts(sellerId: number, page = 1, limit = 10, userId?: number) {
  return useQuery({
    queryKey: ['seller-posts', sellerId, page, limit, userId],
    queryFn: () => socialFeedApi.getSellerPosts(sellerId, page, limit, userId),
    enabled: !!sellerId,
  });
}

export function useMySellerPosts(page = 1, limit = 10) {
  return useQuery({
    queryKey: ['my-seller-posts', page, limit],
    queryFn: () => socialFeedApi.getMyPosts(page, limit),
  });
}

export function useFollowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sellerId: number) => socialFeedApi.follow(sellerId),
    onSuccess: (_, sellerId) => {
      queryClient.invalidateQueries({ queryKey: ['follow-status', sellerId] });
      queryClient.invalidateQueries({ queryKey: ['my-following'] });
      queryClient.invalidateQueries({ queryKey: ['social-feed'] });
      queryClient.invalidateQueries({ queryKey: ['explore-sellers'] });
      queryClient.invalidateQueries({ queryKey: ['featured-social-sellers'] });
    },
  });
}

export function useUnfollowMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (sellerId: number) => socialFeedApi.unfollow(sellerId),
    onSuccess: (_, sellerId) => {
      queryClient.invalidateQueries({ queryKey: ['follow-status', sellerId] });
      queryClient.invalidateQueries({ queryKey: ['my-following'] });
      queryClient.invalidateQueries({ queryKey: ['social-feed'] });
      queryClient.invalidateQueries({ queryKey: ['explore-sellers'] });
      queryClient.invalidateQueries({ queryKey: ['featured-social-sellers'] });
    },
  });
}

export function useCreatePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateSellerPostBody) => socialFeedApi.createPost(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-seller-posts'] });
      queryClient.invalidateQueries({ queryKey: ['social-feed'] });
    },
  });
}

export function useDeletePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: number) => socialFeedApi.deletePost(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-seller-posts'] });
      queryClient.invalidateQueries({ queryKey: ['social-feed'] });
    },
  });
}

export function useUpdatePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, body }: { postId: number; body: UpdateSellerPostBody }) =>
      socialFeedApi.updatePost(postId, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-seller-posts'] });
      queryClient.invalidateQueries({ queryKey: ['social-feed'] });
    },
  });
}

export function useLikePostMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postId: number) => socialFeedApi.likePost(postId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['social-feed'] });
      queryClient.invalidateQueries({ queryKey: ['seller-posts'] });
    },
  });
}
