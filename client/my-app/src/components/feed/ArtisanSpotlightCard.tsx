import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, ArrowRight, ShieldCheck, Feather, MapPin } from 'lucide-react';
import { FollowButton } from '../FollowButton';

interface ArtisanSpotlightCardProps {
  sellerId?: number;
  shopName?: string;
  avatarUrl?: string;
  craftSpecialty?: string;
  quote?: string;
  location?: string;
  followersCount?: number;
  productsCount?: number;
}

export function ArtisanSpotlightCard({
  sellerId = 1,
  shopName = 'Tiệm May Lụa An Nhiên',
  avatarUrl = 'https://images.unsplash.com/photo-1544441893-675973e31985?w=400&q=80',
  craftSpecialty = 'Lụa tơ tằm Bảo Lộc & Áo dài thủ công',
  quote = 'Mỗi thước lụa dệt từ kén vàng nguyên bản, nhuộm sắc màu tự nhiên từ thảo mộc non cao. Chúng tôi lưu giữ từng đường kim mũi chỉ như một khúc ca tri ân cội nguồn thủ công Việt.',
  location = 'Bảo Lộc, Lâm Đồng',
  followersCount = 1420,
  productsCount = 24,
}: ArtisanSpotlightCardProps) {
  return (
    <div className="rounded-xs border border-line-strong bg-[#FBF9F5] p-5 sm:p-6 shadow-xs relative overflow-hidden">
      {/* Decorative accent corner line */}
      <div className="absolute top-0 right-0 w-24 h-24 bg-accent/5 rounded-bl-full pointer-events-none" />

      {/* Editorial Header */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-line/50">
        <div className="flex items-center gap-2">
          <Feather size={14} className="text-accent" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-accent">
            CHUYỆN NGHỀ & TINH HOA CHẾ TÁC • TIÊU ĐIỂM
          </span>
        </div>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-soft hidden sm:inline-flex items-center gap-1">
          <ShieldCheck size={12} className="text-accent" />
          Xưởng Thủ Công Chứng Nhận
        </span>
      </div>

      {/* Main Content Area */}
      <div className="mt-4 flex flex-col md:flex-row gap-5 items-start">
        {/* Atelier Avatar & Identity */}
        <div className="flex sm:flex-col items-center sm:items-start gap-4 shrink-0">
          <div className="relative h-18 w-18 sm:h-20 sm:w-20 rounded-xs overflow-hidden border border-line-strong shadow-xs bg-white">
            <img
              src={avatarUrl}
              alt={shopName}
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-ink leading-tight">
              {shopName}
            </h3>
            <p className="text-xs text-accent font-medium mt-0.5">
              {craftSpecialty}
            </p>
            <p className="text-[11px] text-ink-soft flex items-center gap-1 mt-1">
              <MapPin size={11} />
              {location}
            </p>
          </div>
        </div>

        {/* Editorial Story / Quote */}
        <div className="flex-1 space-y-3">
          <blockquote className="font-display italic text-sm sm:text-base text-ink leading-relaxed border-l-2 border-accent/40 pl-3">
            “{quote}”
          </blockquote>

          {/* Metrics & Badges */}
          <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-ink-soft">
            <span className="inline-flex items-center gap-1 bg-white border border-line px-2.5 py-1 rounded-xs font-semibold text-ink">
              <strong className="text-accent">{followersCount.toLocaleString()}</strong> người mến mộ
            </span>
            <span className="inline-flex items-center gap-1 bg-white border border-line px-2.5 py-1 rounded-xs font-semibold text-ink">
              <strong className="text-accent">{productsCount}</strong> tác phẩm độc bản
            </span>
            <span className="inline-flex items-center gap-1 bg-accent/10 border border-accent/20 px-2.5 py-1 rounded-xs font-bold text-accent uppercase tracking-wider text-[10px]">
              Chế tác 100% thủ công
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Footer Actions */}
      <div className="mt-5 pt-4 border-t border-line/50 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-[11px] text-ink-soft italic">
          Khám phá hành trình gìn giữ nghề truyền thống và các tác phẩm mới nhất từ xưởng.
        </p>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <FollowButton
            sellerId={sellerId}
            size="sm"
          />

          <Link
            to={`/shop/${sellerId}`}
            className="inline-flex items-center gap-1.5 rounded-xs bg-ink px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-white hover:bg-accent transition-colors shadow-xs"
          >
            <span>Ghé thăm xưởng may</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}
