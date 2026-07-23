export const ROLES = {
  ADMIN: 'ADMIN',
  SELLER: 'SELLER',
  USER: 'USER',
} as const;

export type RoleName = (typeof ROLES)[keyof typeof ROLES];
