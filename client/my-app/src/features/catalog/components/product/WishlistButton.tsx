import { useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useRoleAccess } from '@/features/auth/hooks/useRoleAccess';
import { useWishlist } from '@/features/catalog/hooks/useWishlist';
import { tr } from '@/lib/i18n';

interface WishlistButtonProps {
  productId: number;
  className?: string;
}

/** Nút tim yêu thích — guest sẽ được chuyển sang trang đăng nhập. */
export function WishlistButton({ productId, className }: WishlistButtonProps) {
  const { status } = useAuth();
  const { isBuyerMode } = useRoleAccess();
  const navigate = useNavigate();
  const { isWishlisted, toggle, busy } = useWishlist();
  const active = isWishlisted(productId);

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (status !== 'authenticated') {
      navigate('/login', { state: { from: location.pathname } });
      return;
    }
    toggle(productId);
  };

  if (!isBuyerMode) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-label={active ? tr('catalog.bo_yeu_thich') : tr('catalog.them_vao_yeu_thich')}
      aria-pressed={active}
      className={clsx(
        'grid h-8 w-8 place-items-center rounded-full bg-white/90 shadow-sm backdrop-blur transition-all',
        'hover:scale-110 disabled:cursor-not-allowed disabled:opacity-60',
        active ? 'text-accent' : 'text-ink-soft hover:text-accent',
        className,
      )}
    >
      <Heart size={16} fill={active ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}
