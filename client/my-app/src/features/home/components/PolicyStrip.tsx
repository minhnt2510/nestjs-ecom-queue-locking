import {
  Truck,
  RotateCcw,
  ShieldCheck,
  BadgeCheck,
  Headphones,
  type LucideIcon,
} from 'lucide-react';

interface Policy {
  icon: LucideIcon;
  title: string;
  desc: string;
}

const POLICIES: Policy[] = [
  { icon: Truck, title: 'Miễn phí vận chuyển', desc: 'Đơn từ 499k' },
  { icon: RotateCcw, title: 'Đổi trả dễ dàng', desc: 'Trong 7 ngày' },
  { icon: ShieldCheck, title: 'Thanh toán an toàn', desc: 'Nhiều hình thức' },
  { icon: BadgeCheck, title: 'Sản phẩm chính hãng', desc: 'Cam kết 100%' },
  { icon: Headphones, title: 'Hỗ trợ 24/7', desc: '1900 1234' },
];

export function PolicyStrip() {
  return (
    <section
      className="bg-white border border-line/50"
      aria-label="Chính sách"
    >
      <div className="grid grid-cols-2 md:grid-cols-5 divide-x divide-y md:divide-y-0 divide-line/40">
        {POLICIES.map(({ icon: Icon, title, desc }) => (
          <div
            key={title}
            className="flex items-center gap-3 p-4"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-paper-emit text-ink-soft">
              <Icon size={18} aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-ink truncate">
                {title}
              </p>
              <p className="text-[11px] text-ink-soft truncate">{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
