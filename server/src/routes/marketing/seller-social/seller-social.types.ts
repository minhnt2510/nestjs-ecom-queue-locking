export const POST_INCLUDE = {
  seller: {
    select: {
      id: true,
      shopName: true,
      name: true,
      avatar: true,
      shopSetting: { select: { logo: true, banner: true } },
      _count: { select: { sellerFollowers: true } },
    },
  },
  product: {
    select: {
      id: true,
      basePrice: true,
      translations: { select: { name: true }, take: 1 },
      skus: {
        orderBy: { id: 'asc' },
        select: { images: true, price: true },
        where: { deletedAt: null },
        take: 1,
      },
    },
  },
} as const;
