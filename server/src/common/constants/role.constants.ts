export const ROLES = {
  ADMIN: 'ADMIN',
  SELLER: 'SELLER',
  /** Người mua (trước là role USER) */
  USER: 'BUYER',
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSIONS = {
  user: {
    read: 'user:read',
    create: 'user:create',
    update: 'user:update',
    delete: 'user:delete',
  },
  brand: {
    read: 'brand:read',
    create: 'brand:create',
    update: 'brand:update',
    delete: 'brand:delete',
  },
  category: {
    read: 'category:read',
    create: 'category:create',
    update: 'category:update',
    delete: 'category:delete',
  },
  product: {
    read: 'product:read',
    create: 'product:create',
    update: 'product:update',
    delete: 'product:delete',
    moderate: 'product:moderate',
  },
  cart: {
    read: 'cart:read',
    create: 'cart:create',
    update: 'cart:update',
    delete: 'cart:delete',
  },
  order: {
    read: 'order:read',
    create: 'order:create',
    cancel: 'order:cancel',
    updateStatus: 'order:updateStatus',
    manage: 'order:manage',
  },
  review: {
    read: 'review:read',
    create: 'review:create',
    delete: 'review:delete',
    reply: 'review:reply',
  },
  wishlist: {
    read: 'wishlist:read',
    create: 'wishlist:create',
    delete: 'wishlist:delete',
  },
  promotion: {
    read: 'promotion:read',
    create: 'promotion:create',
    update: 'promotion:update',
    delete: 'promotion:delete',
  },
  finance: {
    read: 'finance:read',
    withdraw: 'finance:withdraw',
    manage: 'finance:manage',
  },
  analytics: {
    read: 'analytics:read',
  },
  notification: {
    read: 'notification:read',
    manage: 'notification:manage',
  },
  address: {
    read: 'address:read',
    create: 'address:create',
    update: 'address:update',
    delete: 'address:delete',
  },
} as const;

export const SELLER_PERMISSIONS = [
  'product:read',
  'product:create',
  'product:update',
  'product:delete',
  'order:read',
  'order:manage',
  'order:updateStatus',
  'review:read',
  'review:reply',
  'wishlist:read',
  'wishlist:create',
  'wishlist:delete',
  'promotion:read',
  'promotion:create',
  'promotion:update',
  'promotion:delete',
  'finance:read',
  'finance:withdraw',
  'analytics:read',
  'notification:read',
] as const;

export const USER_PERMISSIONS = [
  'cart:read',
  'cart:create',
  'cart:update',
  'cart:delete',
  'order:read',
  'order:create',
  'order:cancel',
  'review:read',
  'review:create',
  'review:delete',
  'wishlist:read',
  'wishlist:create',
  'wishlist:delete',
  'notification:read',
  'address:read',
  'address:create',
  'address:update',
  'address:delete',
] as const;

const ALL_PERMISSIONS: string[] = Object.values(PERMISSIONS).flatMap((g) =>
  Object.values(g as Record<string, string>),
);

/** Quyền cố định theo vai trò (không còn phân quyền động trong DB). */
export const ROLE_PERMISSIONS: Record<RoleName, ReadonlySet<string>> = {
  ADMIN: new Set(ALL_PERMISSIONS),
  SELLER: new Set(SELLER_PERMISSIONS),
  BUYER: new Set(USER_PERMISSIONS),
};
