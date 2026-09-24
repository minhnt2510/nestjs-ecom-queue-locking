import React, { useState } from 'react';
import { UserPlus, UserCheck, UserX, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../auth/AuthContext';
import { useFollowStatus, useFollowMutation, useUnfollowMutation } from '../api/social-feed';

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

  const { data: statusData, isLoading: isStatusLoading } = useFollowStatus(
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
        toast.success('Đã hủy theo dõi gian hàng');
        onFollowChange?.(false, Math.max(0, followersCount - 1));
      } else {
        await followMutation.mutateAsync(sellerId);
        toast.success('Đang theo dõi gian hàng! Bạn sẽ nhận được tin tức & sản phẩm mới nhất');
        onFollowChange?.(true, followersCount + 1);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Có lỗi xảy ra khi thao tác');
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
            ? 'bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 hover:border-rose-300'
            : 'bg-paper text-ink-soft border border-line hover:border-ink-soft/40'
          : 'bg-accent text-white hover:bg-accent/90 shadow-sm active:scale-95'
      } ${className}`}
      title={isFollowing ? 'Nhấn để hủy theo dõi' : 'Theo dõi để nhận cập nhật từ người bán'}
    >
      {isPending ? (
        <Loader2 size={size === 'xs' ? 12 : 14} className="animate-spin" />
      ) : isFollowing ? (
        isHovered ? (
          <>
            <UserX size={size === 'xs' ? 12 : 14} />
            <span>Bỏ theo dõi</span>
          </>
        ) : (
          <>
            <UserCheck size={size === 'xs' ? 12 : 14} className="text-emerald-600" />
            <span>Đang theo dõi</span>
          </>
        )
      ) : (
        <>
          <UserPlus size={size === 'xs' ? 12 : 14} />
          <span>Theo dõi</span>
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
