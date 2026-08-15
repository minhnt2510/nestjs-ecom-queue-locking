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
} as const;
