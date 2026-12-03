import { useEffect, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Send, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import type { FeedComment } from '@/features/feed/types/feed';
import { socialFeedApi, type PostCommentItem } from '@/features/feed/api/feed';
import { useAuth, errorMessage } from '@/features/auth/context/AuthContext';
import { getRoleName } from '@/features/auth/constants/roles';
import { tr } from '@/lib/i18n';

interface FeedCommentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  postAuthorName: string;
  /** Bài thật của shop: bình luận lưu trên server. Bỏ trống với bài mẫu. */
  backendPostId?: number;
  /** Bình luận có sẵn của bài mẫu (chỉ hiển thị, không lưu server) */
  seedComments: FeedComment[];
  /** Báo số bình luận mới cho thẻ bài đăng */
  onCountChange: (count: number) => void;
}

/** Một dòng bình luận dùng chung cho bài thật và bài mẫu */
interface CommentRow {
  key: string;
  name: string;
  avatar?: string | null;
  content: string;
  time: string;
  isAuthor?: boolean;
  isBuyer?: boolean;
  canDelete?: boolean;
  serverId?: number;
  reply?: { name: string; content: string; time: string };
}

function relativeTime(iso: string): string {
  const diff = Math.max(0, Date.now() - new Date(iso).getTime());
  const min = Math.floor(diff / 60_000);
  if (min < 1) return tr('feed.vua_xong');
  if (min < 60) return tr('feed.phut_truoc', { min: min });
  const hours = Math.floor(min / 60);
  if (hours < 24) return tr('feed.gio_truoc', { hours: hours });
  const days = Math.floor(hours / 24);
  if (days < 30) return tr('feed.ngay_truoc', { days: days });
  return new Date(iso).toLocaleDateString('vi-VN');
}

function Avatar({ name, src }: { name: string; src?: string | null }) {
  if (src) {
    return <img src={src} alt="" className="h-8 w-8 shrink-0 rounded-full border border-line object-cover" />;
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper-emit text-xs font-semibold text-ink-soft">
      {name.trim()[0]?.toUpperCase() ?? '?'}
    </span>
  );
}

/** Hộp bình luận của một bài đăng trên bảng tin. Hiển thị qua portal để luôn nằm giữa màn hình. */
export function FeedCommentDrawer({
  isOpen,
  onClose,
  postAuthorName,
  backendPostId,
  seedComments,
  onCountChange,
}: FeedCommentDrawerProps) {
  const { user, status } = useAuth();
  const queryClient = useQueryClient();
  const [inputText, setInputText] = useState('');
  const [localComments, setLocalComments] = useState<FeedComment[]>(seedComments);
  const isServer = backendPostId !== undefined;
  const isAdmin = getRoleName(user?.role) === 'ADMIN';

  const commentsQuery = useInfiniteQuery({
    queryKey: ['post-comments', backendPostId],
    queryFn: ({ pageParam }) => socialFeedApi.getComments(backendPostId!, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: isOpen && isServer,
  });

  const total = commentsQuery.data?.pages[0]?.total;
  useEffect(() => {
    if (total !== undefined) onCountChange(total);
  }, [total, onCountChange]);

  const addMutation = useMutation({
    mutationFn: (content: string) => socialFeedApi.addComment(backendPostId!, content),
    onSuccess: () => {
      setInputText('');
      void queryClient.invalidateQueries({ queryKey: ['post-comments', backendPostId] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: (commentId: number) => socialFeedApi.deleteComment(backendPostId!, commentId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['post-comments', backendPostId] }),
    onError: (err) => toast.error(errorMessage(err)),
  });

  // Esc để đóng, khóa cuộn trang phía sau khi đang mở
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const rows: CommentRow[] = isServer
    ? (commentsQuery.data?.pages.flatMap((p) => p.data) ?? []).map((c: PostCommentItem) => ({
        key: `s${c.id}`,
        serverId: c.id,
        name: c.user.name,
        avatar: c.user.avatar,
        content: c.content,
        time: relativeTime(c.createdAt),
        isAuthor: c.isAuthor,
        isBuyer: c.isBuyer,
        canDelete: !!user && (user.id === c.user.id || isAdmin),
      }))
    : localComments.map((c) => ({
        key: c.id,
        name: c.userName,
        avatar: c.userAvatar,
        content: c.content,
        time: c.createdAt,
        isBuyer: c.isVerifiedBuyer,
        reply: c.creatorReply
          ? { name: c.creatorReply.creatorName, content: c.creatorReply.content, time: c.creatorReply.createdAt }
          : undefined,
      }));

  const count = isServer ? (total ?? 0) : localComments.length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if (!text || !user) return;
    if (isServer) {
      addMutation.mutate(text);
      return;
    }
    // Bài mẫu: chỉ thêm trên giao diện
    const next: FeedComment[] = [
      {
        id: `local-${Date.now()}`,
        userId: user.id,
        userName: user.name,
        userAvatar: user.avatar ?? '',
        content: text,
        createdAt: tr('feed.vua_xong'),
        likesCount: 0,
      },
      ...localComments,
    ];
    setLocalComments(next);
    onCountChange(next.length);
    setInputText('');
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} />

      <div className="relative flex max-h-[85vh] w-full flex-col overflow-hidden rounded-t-xl border border-line bg-white shadow-xl sm:max-w-lg sm:rounded-xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <MessageCircle size={17} className="text-ink-soft" aria-hidden />
            <h3 className="text-sm font-semibold text-ink">{tr('feed.binh_luan')}{count.toLocaleString('vi-VN')})</h3>
            <span className="truncate text-xs text-ink-soft">· {postAuthorName}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-ink-soft transition-colors hover:bg-paper hover:text-ink"
            aria-label={tr('feed.dong')}
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {isServer && commentsQuery.isLoading && <p className="py-10 text-center text-sm text-ink-soft">{tr('feed.dang_tai_binh_luan')}</p>}
          {isServer && commentsQuery.isError && (
            <p className="py-10 text-center text-sm text-ink-soft">{tr('feed.khong_tai_duoc_binh_luan_thu')}</p>
          )}
          {!commentsQuery.isLoading && rows.length === 0 && (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-ink">{tr('feed.chua_co_binh_luan_nao')}</p>
              <p className="mt-1 text-xs text-ink-soft">{tr('feed.hay_la_nguoi_dau_tien_dat')}</p>
            </div>
          )}

          {rows.map((c) => (
            <div key={c.key} className="space-y-2">
              <div className="flex items-start gap-3">
                <Avatar name={c.name} src={c.avatar} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{c.name}</span>
                    {c.isAuthor && (
                      <span className="rounded-sm bg-paper-emit px-1.5 text-[11px] font-medium text-ink-soft">{tr('feed.tac_gia')}</span>
                    )}
                    {c.isBuyer && (
                      <span className="rounded-sm bg-paper-emit px-1.5 text-[11px] font-medium text-ink-soft">{tr('feed.da_mua_hang')}</span>
                    )}
                    <span className="text-xs text-ink-soft">{c.time}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink">{c.content}</p>
                  <div className="mt-1 flex items-center gap-4">
                    {status === 'authenticated' && (
                      <button
                        type="button"
                        onClick={() => setInputText(`@${c.name} `)}
                        className="text-xs font-medium text-ink-soft hover:text-ink"
                      >
                        {tr('feed.tra_loi')}
                      </button>
                    )}
                    {c.canDelete && c.serverId !== undefined && (
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(c.serverId!)}
                        disabled={deleteMutation.isPending}
                        className="inline-flex items-center gap-1 text-xs text-ink-soft hover:text-accent"
                      >
                        <Trash2 size={12} aria-hidden /> {tr('feed.xoa')}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {c.reply && (
                <div className="ml-11 border-l-2 border-line pl-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink">{c.reply.name}</span>
                    <span className="rounded-sm bg-paper-emit px-1.5 text-[11px] font-medium text-ink-soft">{tr('feed.tac_gia')}</span>
                    <span className="text-xs text-ink-soft">{c.reply.time}</span>
                  </div>
                  <p className="mt-0.5 text-sm leading-relaxed text-ink">{c.reply.content}</p>
                </div>
              )}
            </div>
          ))}

          {isServer && commentsQuery.hasNextPage && (
            <button
              type="button"
              onClick={() => void commentsQuery.fetchNextPage()}
              disabled={commentsQuery.isFetchingNextPage}
              className="w-full py-2 text-sm font-medium text-ink-soft hover:text-ink"
            >
              {commentsQuery.isFetchingNextPage ? tr('feed.dang_tai') : tr('feed.xem_them_binh_luan')}
            </button>
          )}
        </div>

        {status === 'authenticated' && user ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2.5 border-t border-line bg-white p-3 sm:p-4">
            <Avatar name={user.name} src={user.avatar} />
            <input
              type="text"
              value={inputText}
              maxLength={500}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={tr('feed.viet_binh_luan_hoac_hoi_ve')}
              aria-label={tr('feed.noi_dung_binh_luan')}
              className="flex-1 rounded-full border border-line bg-paper-emit/50 px-4 py-2 text-sm text-ink placeholder:text-ink-soft/70 focus:border-ink-soft focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || addMutation.isPending}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white transition-colors hover:bg-accent-strong disabled:opacity-40"
              aria-label={tr('feed.gui_binh_luan')}
            >
              <Send size={14} />
            </button>
          </form>
        ) : (
          <div className="border-t border-line p-4 text-center text-sm text-ink-soft">
            <Link to="/login" state={{ from: '/feed' }} className="font-semibold text-accent hover:underline">
              {tr('feed.dang_nhap')}
            </Link>{' '}
            {tr('feed.de_binh_luan')}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
