import { Link } from 'react-router-dom';
import {
  ChevronRight,
  Smartphone,
  Laptop,
  Headphones,
  Backpack,
  Sparkles,
  Watch,
  Camera,
  Gamepad2,
  BatteryCharging,
  Home,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryControllerFindAll200Item } from '../../../api/hooks';
import { pickName } from '../../../shared/lib/format';

interface CategoryItem {
  name: string;
  icon: LucideIcon;
  to: string;
}

const DEFAULT_CATEGORIES: CategoryItem[] = [
  { name: 'Điện thoại & Tablet', icon: Smartphone, to: '/products?keyword=điện+thoại' },
  { name: 'Laptop & Màn hình', icon: Laptop, to: '/products?keyword=laptop' },
  { name: 'Tai nghe & Âm thanh', icon: Headphones, to: '/products?keyword=tai+nghe' },
  { name: 'Phụ kiện & Ngoại vi', icon: Backpack, to: '/products?keyword=phụ+kiện' },
  { name: 'Thiết bị thông minh', icon: Sparkles, to: '/products?keyword=thông+minh' },
  { name: 'Đồng hồ & Thiết bị đeo', icon: Watch, to: '/products?keyword=đồng+hồ' },
  { name: 'Máy ảnh & Quay phim', icon: Camera, to: '/products?keyword=máy+ảnh' },
  { name: 'Bàn phím & Chuột', icon: Gamepad2, to: '/products?keyword=bàn+phím' },
  { name: 'Sạc dự phòng & Cáp', icon: BatteryCharging, to: '/products?keyword=sạc' },
  { name: 'Gia dụng & Đời sống', icon: Home, to: '/products?keyword=gia+dụng' },
];

export function CategorySidebar({
  categories,
}: {
  categories: CategoryControllerFindAll200Item[];
}) {
  // Merge API categories with defaults so we always have exactly 10 items filling the 400px height
  const items: CategoryItem[] = DEFAULT_CATEGORIES.map((def, idx) => {
    const apiCat = categories[idx];
    if (apiCat) {
      const clean = pickName(apiCat.translations);
      if (clean) {
        return {
          name: clean,
          icon: def.icon,
          to: `/products?categoryId=${apiCat.id}`,
        };
      }
    }
    return def;
  });

  return (
    <div className="bg-white border border-r-0 border-line/50 overflow-hidden h-full flex flex-col">
      <nav className="flex-1 flex flex-col justify-between" aria-label="Danh mục">
        {items.slice(0, 10).map((cat, idx) => {
          const Icon = cat.icon;
          return (
            <Link
              key={idx}
              to={cat.to}
              className="flex items-center gap-3 px-4 h-10 text-ink hover:bg-accent-soft hover:text-accent transition-colors border-b border-line/20 last:border-0 group"
            >
              <Icon
                size={16}
                className="text-ink-soft group-hover:text-accent shrink-0 transition-colors"
                aria-hidden
              />
              <span className="flex-1 truncate text-xs font-medium">
                {cat.name}
              </span>
              <ChevronRight
                size={13}
                className="text-ink-soft/40 group-hover:text-accent transition-colors shrink-0"
                aria-hidden
              />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
