import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import {
  Apple,
  Baby,
  Backpack,
  Bike,
  Book,
  Briefcase,
  Camera,
  Car,
  Clock,
  Coffee,
  Dumbbell,
  Flower2,
  Footprints,
  Gamepad2,
  Gem,
  Gift,
  Headphones,
  Home,
  Lamp,
  Laptop,
  Leaf,
  Music,
  Paintbrush,
  PawPrint,
  PenTool,
  Plane,
  Printer,
  Scissors,
  Shirt,
  Smartphone,
  Sofa,
  Sparkles,
  Tv,
  Umbrella,
  Utensils,
  Wallet,
  Watch,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type { CategoryControllerFindAll200Item } from '../../api/hooks';
import { pickName } from '../../lib/format';

const CAT_ICONS: LucideIcon[] = [
  Shirt, Smartphone, Laptop, Footprints, Backpack,
  Watch, Camera, Gamepad2, Home, Leaf,
  Baby, PawPrint, Book, Apple, Car,
  Sparkles, Wrench, Dumbbell, Music, Gift,
  Tv, Printer, Lamp, Coffee, Utensils,
  Bike, Plane, Flower2, Briefcase, Umbrella,
  Scissors, PenTool, Wallet, Clock, Headphones,
  Gem, Paintbrush, Sofa,
];

export function HomeCategories({ categories }: { categories: CategoryControllerFindAll200Item[] }) {
  const topCats = categories;

  return (
    <section className="mt-4 bg-white border border-line/50 overflow-hidden">
      {/* header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-line/60">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-ink">
          Danh Mục
        </h2>
        <Link
          to="/products"
          className="flex items-center gap-1 text-xs text-accent hover:opacity-80 transition-opacity font-medium"
        >
          Xem tất cả <ArrowRight size={13} />
        </Link>
      </div>

      {/* grid */}
      <div className="grid grid-cols-5 md:grid-cols-10">
        {topCats.map((cat, idx) => {
          const Icon = CAT_ICONS[idx % CAT_ICONS.length];
          return (
            <Link
              key={cat.id}
              to={`/products?categoryId=${cat.id}`}
              className="flex flex-col items-center gap-2 py-4 px-2 hover:bg-accent-soft transition-colors group border-r border-b border-line/40 last:border-r-0"
            >
              <span className="grid h-12 w-12 place-items-center bg-accent-soft text-accent group-hover:text-accent-strong transition-colors">
                <Icon size={22} aria-hidden />
              </span>
              <span className="text-[11px] text-center leading-tight text-ink-soft group-hover:text-accent transition-colors font-medium line-clamp-2 min-h-[28px]">
                {pickName(cat.translations) ?? `Danh mục ${cat.id}`}
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
