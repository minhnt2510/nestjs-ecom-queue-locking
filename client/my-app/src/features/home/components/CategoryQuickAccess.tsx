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
    name: "Bút Ký",
    img: "/uploads/products/metal_pens/pen_01.jpg",
    to: "/products?keyword=bút",
  },
  {
    name: "Kính Mát",
    img: "/uploads/products/sunglasses/glass_01.jpg",
    to: "/products?keyword=kính",
  },
  {
    name: "Áo Thun",
    img: "/uploads/products/tshirts/tshirt_01.jpg",
    to: "/products?keyword=áo+thun",
  },
  {
    name: "Quần Tây",
    img: "/uploads/products/trousers/trouser_01.jpg",
    to: "/products?keyword=quần",
  },
  {
    name: "Áo Sơ Mi",
    img: "/uploads/products/shirts/shirt_01.jpg",
    to: "/products?keyword=sơ+mi",
  },
  {
    name: "Đồng Hồ Cơ",
    img: "/uploads/products/watches/watch_01.jpg",
    to: "/products?keyword=đồng+hồ",
  },
  {
    name: "Serum Dưỡng Da",
    img: "/uploads/products/skincare_serum/serum_01.jpg",
    to: "/products?keyword=serum",
  },
  {
    name: "Lụa Tơ Tằm",
    img: "/uploads/products/fashion_silk/silk_01.jpg",
    to: "/products?keyword=lụa",
  },
  {
    name: "Đồ Da Khâu Tay",
    img: "/uploads/products/leather_bespoke/leather_01.jpg",
    to: "/products?keyword=da",
  },
  {
    name: "Nước Hoa Niche",
    img: "/uploads/products/scent_tea/scent_01.jpg",
    to: "/products?keyword=nước+hoa",
  },
  {
    name: "Nến Thơm Grasse",
    img: "/uploads/products/scent_tea/scent_04.jpg",
    to: "/products?keyword=nến",
  },
  {
    name: "Gốm Wabi-Sabi",
    img: "/uploads/products/decor_ceramics/decor_04.jpg",
    to: "/products?keyword=gốm",
  },
  {
    name: "Trà Cổ Truyền",
    img: "/uploads/products/scent_tea/scent_07.jpg",
    to: "/products?keyword=trà",
  },
  {
    name: "Túi Da Duffle",
    img: "/uploads/products/leather_bespoke/leather_05.jpg",
    to: "/products?keyword=túi",
  },
];

export function CategoryQuickAccess() {
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleScroll = (dir: "left" | "right") => {
    if (!scrollRef.current) return;
    const delta = dir === "left" ? -280 : 280;
    scrollRef.current.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <section className="relative my-4">
      <div className="relative group/bar">
        {/* Nút lùi */}
        <button
          type="button"
          onClick={() => handleScroll("left")}
          aria-label="Cuộn sang trái"
          className="hidden md:flex absolute -left-3.5 top-1/2 -translate-y-1/2 z-10 h-7 w-7 items-center justify-center rounded-full bg-white shadow-md border border-gray-200 text-gray-700 hover:bg-gray-50 hover:text-black transition cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {/* Thanh cuộn ngang chứa các danh mục */}
        <div
          ref={scrollRef}
          tabIndex={0}
          aria-label="Danh mục nổi bật"
          className="flex items-center gap-3 overflow-x-auto py-2 px-1 scrollbar-none focus:outline-none focus:ring-1 focus:ring-black/20 rounded-md"
        >
          {QUICK_CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              to={cat.to}
              className="flex flex-col items-center shrink-0 w-[84px] p-2 rounded-lg hover:bg-gray-50 transition group"
            >
              <div className="relative h-14 w-14 rounded-full p-1 bg-gradient-to-tr from-gray-100 to-gray-200 group-hover:from-amber-100 group-hover:to-amber-200 transition">
                <div className="h-full w-full rounded-full overflow-hidden bg-white">
                  <img
                    src={cat.img}
                    alt={cat.name}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-110 transition duration-300"
                  />
                </div>
              </div>
              <span className="mt-1.5 text-xs text-center text-gray-700 font-medium line-clamp-1 group-hover:text-black transition">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>

        {/* Nút tiến */}
        <button
          type="button"
          onClick={() => handleScroll("right")}
          aria-label="Cuộn sang phải"
          className="hidden md:flex absolute -right-3.5 top-1/2 -translate-y-1/2 z-10 h-7 w-7 items-center justify-center rounded-full bg-white shadow-md border border-gray-200 text-gray-700 hover:bg-gray-50 hover:text-black transition cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
