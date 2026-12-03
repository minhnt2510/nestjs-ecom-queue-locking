import React, { useState } from 'react';
import { UserPlus, UserCheck, UserX, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useFollowStatus, useFollowMutation, useUnfollowMutation } from '@/features/feed/api/feed';
import { tr } from '@/lib/i18n';

export interface FollowButtonProps {
  sellerId: number;
  initialFollowing?: boolean;
  initialCount?: number;
  size?: 'xs' | 'sm' | 'md';
  showCount?: boolean;
  className?: string;
  onFollowChange?: (isFollowing: boolean, newCount: number) => void;
}

export function FollowButton({
  sellerId,
  initialFollowing,
  initialCount,
  size = 'sm',
  showCount = false,
  className = '',
  onFollowChange,
}: FollowButtonProps) {
  const { user, status } = useAuth();
  const [isHovered, setIsHovered] = useState(false);

  const { data: statusData } = useFollowStatus(
    sellerId,
    status === 'authenticated' && initialFollowing === undefined
  );

  const isFollowing = initialFollowing ?? statusData?.following ?? false;
  const followersCount = initialCount ?? statusData?.followersCount ?? 0;

  const followMutation = useFollowMutation();
  const unfollowMutation = useUnfollowMutation();
  const isPending = followMutation.isPending || unfollowMutation.isPending;

  const isSelf = user?.id === sellerId;

  if (isSelf) {
    return null; // Can't follow self
  }

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (status !== 'authenticated') {
      toast.error('Vui lòng đăng nhập để theo dõi gian hàng này');
      return;
    }

    try {
      if (isFollowing) {
        await unfollowMutation.mutateAsync(sellerId);
        toast.success(tr('feed.da_huy_theo_doi_gian_hang'));
        onFollowChange?.(false, Math.max(0, followersCount - 1));
      } else {
        await followMutation.mutateAsync(sellerId);
        toast.success(tr('feed.dang_theo_doi_gian_hang_ban'));
        onFollowChange?.(true, followersCount + 1);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr('feed.co_loi_xay_ra_khi_thao'));
    }
  };

  const sizeClasses = {
    xs: 'px-2 py-0.5 text-xs gap-1',
    sm: 'px-3 py-1.5 text-xs font-medium gap-1.5',
    md: 'px-4 py-2 text-sm font-semibold gap-2',
  }[size];

  return (
    <button
      type="button"
      onClick={handleToggle}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      disabled={isPending}
      className={`inline-flex items-center justify-center rounded-full transition-all duration-200 cursor-pointer ${sizeClasses} ${
        isFollowing
          ? isHovered
            ? 'bg-accent-soft text-accent border border-accent/30 hover:bg-accent-soft hover:border-accent/30'
            : 'bg-paper text-ink-soft border border-line hover:border-ink-soft/40'
          : 'bg-accent text-white hover:bg-accent/90 shadow-sm active:scale-95'
      } ${className}`}
      title={isFollowing ? tr('feed.nhan_de_huy_theo_doi') : tr('feed.theo_doi_de_nhan_cap_nhat')}
    >
      {isPending ? (
        <Loader2 size={size === 'xs' ? 12 : 14} className="animate-spin" />
      ) : isFollowing ? (
        isHovered ? (
          <>
            <UserX size={size === 'xs' ? 12 : 14} />
            <span>{tr('feed.bo_theo_doi')}</span>
          </>
        ) : (
          <>
            <UserCheck size={size === 'xs' ? 12 : 14} className="text-success" />
            <span>{tr('feed.dang_theo_doi')}</span>
          </>
        )
      ) : (
        <>
          <UserPlus size={size === 'xs' ? 12 : 14} />
          <span>{tr('feed.theo_doi')}</span>
        </>
      )}

      {showCount && (
        <span
          className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] ${
            isFollowing ? 'bg-line/60 text-ink-soft' : 'bg-white/20 text-white'
          }`}
        >
          {followersCount}
        </span>
      )}
    </button>
  );
}
