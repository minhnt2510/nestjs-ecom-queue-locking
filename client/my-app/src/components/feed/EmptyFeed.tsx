import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Users, Store, ArrowRight, Rss } from 'lucide-react';

export function EmptyFeed() {
  return (
    <div className="rounded-2xl border border-line/60 bg-white p-8 text-center shadow-xs">
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-accent/10 text-accent mb-4">
        <Rss size={32} />
      </div>

      <h2 className="text-lg font-bold text-ink mb-1.5">
        Bảng tin của bạn đang trống
      </h2>
      <p className="text-sm text-ink-soft max-w-md mx-auto mb-6 leading-relaxed">
        Khi bạn theo dõi các gian hàng trên sàn, tất cả các bài đăng chia sẻ hàng mới về,
        thông báo ưu đãi và hậu trường xưởng may sẽ xuất hiện tại đây!
      </p>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/explore"
          className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-accent/90 transition-all active:scale-95"
        >
          <Users size={16} />
          <span>Khám phá các gian hàng uy tín</span>
          <ArrowRight size={15} />
        </Link>

        <Link
          to="/shops"
          className="inline-flex items-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper transition-colors"
        >
          <Store size={16} />
          <span>Danh bạ người bán</span>
        </Link>
      </div>
    </div>
  );
}
