import { useAuth } from '@/features/auth/context/AuthContext';
import { getRoleHome, getRoleName } from '@/features/auth/constants/roles';

export function useRoleAccess() {
  const { viewMode, user } = useAuth();
  const role = getRoleName(user?.role);

  return {
    isBuyerMode: viewMode === 'BUYER',
    isSellerMode: viewMode === 'SELLER',
    isAdminMode: viewMode === 'ADMIN',
    isAdmin: role === 'ADMIN',
    isSeller: role === 'SELLER',
    isBuyer: role === 'BUYER',
    homePath: getRoleHome(role),
    canAccessSeller: role === 'ADMIN' || role === 'SELLER',
    canAccessAdmin: role === 'ADMIN',
  };
}
