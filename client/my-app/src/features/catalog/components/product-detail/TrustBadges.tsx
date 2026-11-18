import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Gem, PackageCheck, PackageOpen, RefreshCcw, ShieldCheck, Watch } from 'lucide-react';

const CATEGORY = { LEATHER: 43, WATCH_JEWEL: 44, SCENT: 45, DECOR: 46 } as const;

interface Badge {
  icon: ReactNode;
  title: string;
  desc: string;
}

/** Cam kết của xưởng theo ngành hàng — khớp mục "Bảo hành & đổi trả" trong mô tả sản phẩm. */
function warrantyBadge(categoryId: number | undefined, productName: string): Badge {
  const name = productName.toLocaleLowerCase('vi');
  if (categoryId === CATEGORY.LEATHER)
    return { icon: <ShieldCheck size={18} aria-hidden />, title: 'Bảo hành da 2 năm', desc: 'Bảo dưỡng, làm sạch trọn đời tại xưởng' };
  if (name.includes('đồng hồ'))
    return { icon: <Watch size={18} aria-hidden />, title: 'Bảo hành máy 24 tháng', desc: 'Chỉnh dây, thay pin miễn phí' };
  if (name.includes('kính'))
    return { icon: <ShieldCheck size={18} aria-hidden />, title: 'Bảo hành gọng 12 tháng', desc: 'Siết ốc, chỉnh càng miễn phí' };
  if (name.includes('bút'))
    return { icon: <ShieldCheck size={18} aria-hidden />, title: 'Bảo hành 12 tháng', desc: 'Cơ chế bút, ngòi và nắp' };
  if (categoryId === CATEGORY.WATCH_JEWEL)
    return { icon: <Gem size={18} aria-hidden />, title: 'Làm sáng bạc trọn đời', desc: 'Cam kết chất liệu bạc 925' };
  if (categoryId === CATEGORY.DECOR)
    return { icon: <PackageCheck size={18} aria-hidden />, title: 'Vỡ khi giao đổi mới', desc: 'Đóng gói chống sốc 5 lớp' };
  if (categoryId === CATEGORY.SCENT)
    return { icon: <PackageCheck size={18} aria-hidden />, title: 'Niêm phong nguyên vẹn', desc: 'Vỡ, rò rỉ khi giao được đổi mới' };
  return { icon: <BadgeCheck size={18} aria-hidden />, title: 'May thủ công tại tiệm', desc: 'Hoàn tiền nếu không đúng mô tả' };
}

export function TrustBadges({ categoryId, productName, hasSizes }: { categoryId?: number; productName: string; hasSizes: boolean }) {
  const badges: Badge[] = [
    warrantyBadge(categoryId, productName),
    hasSizes
      ? { icon: <RefreshCcw size={18} aria-hidden />, title: 'Đổi size miễn phí 7 ngày', desc: 'Sản phẩm chưa qua sử dụng' }
      : { icon: <RefreshCcw size={18} aria-hidden />, title: 'Đổi trả trong 7 ngày', desc: 'Lỗi hoặc không đúng mô tả' },
    { icon: <PackageOpen size={18} aria-hidden />, title: 'Đồng kiểm khi nhận', desc: 'Mở hộp kiểm tra trước khi trả tiền (COD)' },
  ];
  return (
    <div className="mt-5 rounded-lg border border-line bg-paper-emit/40 p-3">
      <ul className="grid gap-3 sm:grid-cols-3">
        {badges.map((b) => (
          <li key={b.title} className="flex items-start gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-accent shadow-xs">{b.icon}</span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-ink">{b.title}</span>
              <span className="block text-[11px] leading-snug text-ink-soft">{b.desc}</span>
            </span>
          </li>
        ))}
      </ul>
      <Link to="/chinh-sach/quy-che#cam-ket" className="mt-2.5 inline-block text-[11px] font-semibold text-accent hover:underline">
        Xem chi tiết cam kết dịch vụ →
      </Link>
    </div>
  );
}
