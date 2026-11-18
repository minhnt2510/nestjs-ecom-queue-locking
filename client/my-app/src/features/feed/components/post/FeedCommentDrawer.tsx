import React, { useState } from 'react';
import { X, Heart, Send, CheckCircle2, MessageCircle, Sparkles } from 'lucide-react';
import type { FeedComment } from '@/features/feed/types/feed';
import { useAuth } from '@/features/auth/context/AuthContext';
import { toast } from 'sonner';

interface FeedCommentDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  comments: FeedComment[];
  totalCount: number;
  postAuthorName: string;
  onAddComment: (text: string) => void;
}

const QUICK_EMOJIS = ['❤️', '🔥', '👏', '🥰', '💯', '🛍️', '✨', '⭐'];

export function FeedCommentDrawer({
  isOpen,
  onClose,
  comments,
  totalCount,
  postAuthorName,
  onAddComment,
}: FeedCommentDrawerProps) {
  const { user } = useAuth();
  const [inputText, setInputText] = useState('');
  const [commentLikes, setCommentLikes] = useState<Record<string, { count: number; liked: boolean }>>({});

  if (!isOpen) return null;

  const handleToggleLikeComment = (commentId: string, initialLikes: number) => {
    setCommentLikes((prev) => {
      const current = prev[commentId] || { count: initialLikes, liked: false };
      const nextLiked = !current.liked;
      return {
        ...prev,
        [commentId]: {
          liked: nextLiked,
          count: nextLiked ? current.count + 1 : current.count - 1,
        },
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = inputText.trim();
    if (!text) return;
    onAddComment(text);
    setInputText('');
    toast.success('Đã gửi bình luận của bạn!');
  };

  const handleAddEmoji = (emoji: string) => {
    setInputText((prev) => prev + emoji);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-ink/70 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Drawer Dialog */}
      <div className="relative z-10 w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-xl shadow-2xl border border-line-strong flex flex-col max-h-[85vh] sm:max-h-[80vh] overflow-hidden animate-in fade-in slide-in-from-bottom duration-200">
        {/* Drawer Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-line bg-paper-emit/40">
          <div className="flex items-center gap-2">
            <MessageCircle size={18} className="text-accent" />
            <h3 className="font-bold text-sm text-ink sm:text-base">
              Bình luận ({totalCount})
            </h3>
            <span className="text-[11px] text-ink-soft truncate max-w-[150px]">
              · {postAuthorName}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-paper text-ink-soft hover:text-ink transition-colors cursor-pointer"
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* Comments List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {comments.length === 0 ? (
            <div className="py-12 text-center text-ink-soft">
              <Sparkles size={28} className="mx-auto text-accent/40 mb-2" />
              <p className="text-sm font-semibold">Chưa có bình luận nào</p>
              <p className="text-xs text-ink-soft/70 mt-1">
                Hãy là người đầu tiên để lại ý kiến hoặc đặt câu hỏi cho người bán!
              </p>
            </div>
          ) : (
            comments.map((c) => {
              const likeState = commentLikes[c.id] || {
                count: c.likesCount,
                liked: c.hasLiked || false,
              };

              return (
                <div key={c.id} className="space-y-2">
                  <div className="flex items-start gap-3">
                    <img
                      src={c.userAvatar}
                      alt={c.userName}
                      className="h-8 w-8 rounded-full object-cover border border-line shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-ink">
                          {c.userName}
                        </span>

                        {c.isVerifiedBuyer && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.2 text-[9px] font-bold text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={9} />
                            <span>Đã mua hàng</span>
                          </span>
                        )}

                        {c.badge && (
                          <span className="rounded-full bg-amber-50 px-1.5 py-0.2 text-[9px] font-bold text-amber-700 border border-amber-200">
                            {c.badge}
                          </span>
                        )}

                        <span className="text-[10px] text-ink-soft">
                          {c.createdAt}
                        </span>
                      </div>

                      <p className="text-xs text-ink/90 mt-1 leading-relaxed">
                        {c.content}
                      </p>

                      <div className="flex items-center gap-4 mt-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleLikeComment(c.id, c.likesCount)}
                          className={`inline-flex items-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
                            likeState.liked ? 'text-rose-600 font-bold' : 'text-ink-soft hover:text-rose-600'
                          }`}
                        >
                          <Heart
                            size={11}
                            className={likeState.liked ? 'fill-rose-600 text-rose-600' : ''}
                          />
                          <span>{likeState.count}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setInputText(`@${c.userName} `)}
                          className="text-[11px] text-ink-soft hover:text-accent font-medium cursor-pointer"
                        >
                          Trả lời
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Creator / Shop Reply Thread */}
                  {c.creatorReply && (
                    <div className="ml-10 pl-3 border-l-2 border-accent/30 flex items-start gap-2.5 pt-1">
                      <div className="h-6 w-6 rounded-full bg-accent text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                        Shop
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-accent">
                            {c.creatorReply.creatorName}
                          </span>
                          <span className="rounded-xs bg-accent/10 px-1 py-0.2 text-[8px] font-extrabold uppercase text-accent">
                            Tác giả
                          </span>
                          <span className="text-[10px] text-ink-soft">
                            {c.creatorReply.createdAt}
                          </span>
                        </div>
                        <p className="text-xs text-ink/80 mt-0.5 leading-relaxed">
                          {c.creatorReply.content}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Quick Emoji Bar */}
        <div className="flex items-center gap-1 px-4 py-1.5 bg-paper-emit/50 border-t border-line/50 overflow-x-auto scrollbar-none">
          <span className="text-[10px] font-bold text-ink-soft uppercase shrink-0 mr-1">
            Phản ứng nhanh:
          </span>
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleAddEmoji(emoji)}
              className="px-2 py-0.5 text-sm hover:scale-125 transition-transform cursor-pointer"
            >
              {emoji}
            </button>
          ))}
        </div>

        {/* Comment Input Footer */}
        <form
          onSubmit={handleSubmit}
          className="p-3 sm:p-4 bg-white border-t border-line flex items-center gap-2.5"
        >
          <div className="h-8 w-8 rounded-full bg-accent/15 text-accent font-bold text-xs flex items-center justify-center shrink-0">
            {user?.name?.[0]?.toUpperCase() || 'U'}
          </div>

          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Để lại bình luận hoặc hỏi về sản phẩm..."
            className="flex-1 rounded-full border border-line bg-paper-emit/50 px-4 py-2 text-xs text-ink placeholder:text-ink-soft/70 focus:border-accent focus:bg-white focus:outline-none"
          />

          <button
            type="submit"
            disabled={!inputText.trim()}
            className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-accent text-white hover:bg-accent-strong disabled:opacity-40 disabled:hover:bg-accent transition-colors cursor-pointer shrink-0"
            aria-label="Gửi bình luận"
          >
            <Send size={13} />
          </button>
        </form>
      </div>
    </div>
  );
}
