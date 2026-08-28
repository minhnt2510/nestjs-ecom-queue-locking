import { useAuth } from './AuthContext';

export function useRoleAccess() {
  const { viewMode, user } = useAuth();

  return {
    isBuyerMode: viewMode === 'BUYER',
    isSellerMode: viewMode === 'SELLER',
    isAdminMode: viewMode === 'ADMIN',
    canAccessSeller: user?.roleId === 1 || user?.roleId === 2,
    canAccessAdmin: user?.roleId === 1,
  };
}
