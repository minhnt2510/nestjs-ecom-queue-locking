import { Truck, Headphones, Phone, Mail } from 'lucide-react';

export function TopAnnouncementBar() {
  return (
    <div
      className="hidden md:block border-b border-white/10"
      style={{ background: 'var(--accent-strong)' }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 h-7 text-[11px] text-white/80">
        <div className="flex items-center gap-1.5 font-medium">
          <Truck size={13} className="text-white" aria-hidden />
          <span>
            Miễn phí vận chuyển cho đơn từ{' '}
            <strong className="font-bold text-white">499k</strong>
          </span>
        </div>
        <div className="flex items-center gap-3 text-white/70">
          <span className="flex items-center gap-1 hover:text-white transition-colors">
            <Headphones size={12} aria-hidden />
            Hỗ trợ 24/7
          </span>
          <span className="text-white/30" aria-hidden>
            ·
          </span>
          <a
            href="tel:19001234"
            className="flex items-center gap-1 hover:text-white transition-colors"
          >
            <Phone size={12} aria-hidden />
            1900 1234
          </a>
          <span className="text-white/30" aria-hidden>
            ·
          </span>
          <a
            href="mailto:support@san.vn"
            className="flex items-center gap-1 hover:text-white transition-colors"
          >
            <Mail size={12} aria-hidden />
            support@san.vn
          </a>
        </div>
      </div>
    </div>
  );
}
