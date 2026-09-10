import { useRef } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface QuickCategory {
  name: string;
  img: string;
  to: string;
}

const QUICK_CATEGORIES: QuickCategory[] = [
  {
    name: "Điện thoại",
    img: "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=điện+thoại",
  },
  {
    name: "Laptop",
    img: "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=laptop",
  },
  {
    name: "Tai nghe",
    img: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=tai+nghe",
  },
  {
    name: "Đồng hồ",
    img: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=đồng+hồ",
  },
  {
    name: "Loa",
    img: "https://images.unsplash.com/photo-1545454675-3531b543be5d?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=loa",
  },
  {
    name: "Máy ảnh",
    img: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=máy+ảnh",
  },
  {
    name: "Bàn phím",
    img: "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=bàn+phím",
  },
  {
    name: "Chuột",
    img: "https://images.unsplash.com/photo-1615663245857-ac93bb7c39e7?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=chuột",
  },
  {
    name: "Sạc dự phòng",
    img: "https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=sạc",
  },
  {
    name: "Màn hình",
    img: "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=màn+hình",
  },
  {
    name: "Smart Home",
    img: "https://images.unsplash.com/photo-1558002038-1055907df827?w=140&auto=format&fit=crop&q=80",
    to: "/products?keyword=thông+minh",
  },
  {
    name: "Phụ kiện",
    img: "https://cdn2.fptshop.com.vn/unsafe/1920x0/filters:format(webp):quality(75)/phu_kien_may_anh_thumbnail_a3e5254042.jpg",
    to: "/products",
  },
];

export function CategoryQuickAccess() {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (scrollRef.current) {
      const offset = direction === "left" ? -280 : 280;
      scrollRef.current.scrollBy({ left: offset, behavior: "smooth" });
    }
  };

  return (
    <section
      className="relative bg-white border border-line/50 p-4"
      aria-label="Danh mục nhanh"
    >
      {/* Scroll Left Button */}
      <button
        type="button"
        onClick={() => scroll("left")}
        className="absolute left-1 top-1/2 -translate-y-1/2 z-10 grid h-8 w-8 place-items-center rounded-full bg-white shadow-md border border-line hover:border-accent text-ink-soft hover:text-accent transition-colors"
        aria-label="Cuộn sang trái"
      >
        <ChevronLeft size={18} aria-hidden />
      </button>

      {/* Categories Row */}
      <div
        ref={scrollRef}
        className="flex gap-4 sm:gap-6 overflow-x-auto no-scrollbar px-6 py-2 scroll-smooth"
      >
        {QUICK_CATEGORIES.map(({ name, img, to }) => (
          <Link
            key={name}
            to={to}
            className="flex flex-col items-center gap-2 shrink-0 group w-[76px]"
          >
            <div className="w-16 h-16 rounded-full overflow-hidden bg-paper-emit border border-line/60 p-1 group-hover:border-accent group-hover:shadow-md group-hover:scale-105 transition-all duration-200">
              <img
                src={img}
                alt={name}
                className="w-full h-full object-cover rounded-full"
                loading="lazy"
              />
            </div>
            <span className="text-xs font-medium text-ink-soft text-center group-hover:text-accent transition-colors truncate w-full">
              {name}
            </span>
          </Link>
        ))}
      </div>

      {/* Scroll Right Button */}
      <button
        type="button"
        onClick={() => scroll("right")}
        className="absolute right-1 top-1/2 -translate-y-1/2 z-10 grid h-8 w-8 place-items-center rounded-full bg-white shadow-md border border-line hover:border-accent text-ink-soft hover:text-accent transition-colors"
        aria-label="Cuộn sang phải"
      >
        <ChevronRight size={18} aria-hidden />
      </button>
    </section>
  );
}
