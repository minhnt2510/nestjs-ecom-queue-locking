export const ROLES = {
  ADMIN: 'ADMIN',
  SELLER: 'SELLER',
  USER: 'USER',
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];

export const PERMISSIONS = {
  role: {
    read: 'role:read',
    create: 'role:create',
    update: 'role:update',
    delete: 'role:delete',
    assign: 'role:assign',
  },
  permission: {
    read: 'permission:read',
    create: 'permission:create',
    update: 'permission:update',
    delete: 'permission:delete',
  },
  language: {
    create: 'language:create',
    update: 'language:update',
    delete: 'language:delete',
  },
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
  subAccount: {
    read: 'subAccount:read',
    create: 'subAccount:create',
    update: 'subAccount:update',
    delete: 'subAccount:delete',
  },
  notification: {
    read: 'notification:read',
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
  'subAccount:read',
  'subAccount:create',
  'subAccount:update',
  'subAccount:delete',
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
