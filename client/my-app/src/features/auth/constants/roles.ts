export type RoleName = 'ADMIN' | 'SELLER' | 'BUYER';

/** Only recognize role names supplied by the profile API, never database IDs. */
export function getRoleName(name: string | null | undefined): RoleName | null {
  return name === 'ADMIN' || name === 'SELLER' || name === 'BUYER' ? name : null;
}

export function getRoleHome(role: RoleName | null): string {
  if (role === 'ADMIN') return '/admin';
  if (role === 'SELLER') return '/seller';
  return '/';
}
