import { useAuth } from './AuthContext';
import { getRoleHome, getRoleName } from './roles';

export function useRoleAccess() {
  const { viewMode, user } = useAuth();
  const role = getRoleName(user?.role?.name);

  return {
    isBuyerMode: viewMode === 'BUYER',
    isSellerMode: viewMode === 'SELLER',
    isAdminMode: viewMode === 'ADMIN',
    isAdmin: role === 'ADMIN',
    isSeller: role === 'SELLER',
    isBuyer: role === 'USER',
    homePath: getRoleHome(role),
    canAccessSeller: role === 'ADMIN' || role === 'SELLER',
    canAccessAdmin: role === 'ADMIN',
  };
}
