export const POST_INCLUDE = {
  seller: {
    select: {
      id: true,
      name: true,
      avatar: true,
      shop: { select: { name: true, logo: true, banner: true } },
      _count: { select: { followers: true } },
    },
  },
} as const;

/** Số lượt thích = số người trong likedUserIds. */
export function withLikes<P extends { likedUserIds: number[] }>(p: P) {
  return { ...p, likesCount: p.likedUserIds.length };
}
