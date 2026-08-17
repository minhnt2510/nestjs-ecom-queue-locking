import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import clsx from "clsx";
import { ArrowRight, ImageIcon, Search } from "lucide-react";
import {
  useBrandControllerFindAll,
  useCategoryControllerFindAll,
  useProductControllerFindAll,
} from "../api/hooks";
import type { ProductControllerFindAllParams } from "../api/hooks";
import { Button } from "../components/ui/Button";
import { ProductCard } from "../components/ProductCard";
import { firstImage, pickName } from "../lib/format";

const TRENDING_KEYWORDS = [
  "Samsung",
  "iPhone",
  "Tai nghe",
  "Laptop",
  "Đồng hồ",
];

const TABS = [
  { key: "new", label: "Mới nhất", sortBy: "createdAt", order: "desc" },
  { key: "cheap", label: "Giá thấp", sortBy: "price", order: "asc" },
  { key: "premium", label: "Giá cao", sortBy: "price", order: "desc" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function HomePage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>("new");
  const [keyword, setKeyword] = useState("");

  const activeTab = TABS.find((t) => t.key === tab)!;
  const discoverParams: ProductControllerFindAllParams = {
    page: 1,
    limit: 8,
    sortBy: activeTab.sortBy,
    order: activeTab.order,
  };

  const newestQuery = useProductControllerFindAll(
    { page: 1, limit: 4, sortBy: "createdAt", order: "desc" },
    { query: { select: (res) => res.data } },
  );
  const discoverQuery = useProductControllerFindAll(discoverParams, {
    query: { select: (res) => res.data },
  });
  const brandQuery = useBrandControllerFindAll({
    query: { select: (res) => res.data },
  });
  const categoryQuery = useCategoryControllerFindAll({
    query: { select: (res) => res.data },
  });

  const newest = newestQuery.data?.data ?? [];
  const products = discoverQuery.data?.data ?? [];
  const heroImage = newest
    .map((product) => firstImage(product.skus[0]?.images))
    .find(Boolean);

  return (
    <div>
      <header className="banner relative overflow-hidden">
        <div
          className="absolute inset-0 bg-[linear-gradient(135deg,var(--ink)_0%,var(--accent)_55%,oklch(38%_0.18_18)_100%)]"
          aria-hidden
        />
        <div className="banner-grid absolute inset-0" aria-hidden />
        <div
          className="absolute -left-32 top-1/4 h-96 w-96 rounded-full bg-accent/50 blur-3xl"
          aria-hidden
        />
        <div
          className="absolute -bottom-16 -right-24 h-96 w-96 rounded-full bg-accent-2/40 blur-3xl"
          aria-hidden
        />

        {heroImage && (
          <img
            src={heroImage}
            alt=""
            aria-hidden
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}

        <div
          className="absolute inset-0 bg-gradient-to-r from-ink/90 via-ink/60 to-ink/25"
          aria-hidden
        />
        <div
          className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-paper to-transparent"
          aria-hidden
        />

        <div className="relative mx-auto w-full max-w-6xl px-6 py-20 lg:py-28">
          <p className="eyebrow">Atelier — cửa hàng công nghệ</p>
          <h1 className="display mt-6 max-w-3xl">
            Thiết bị <em>đáng giá</em>,
            <br />
            tuyển chọn kỹ lưỡng
          </h1>
          <p className="lede mt-6 max-w-xl">
            {discoverQuery.data
              ? `${discoverQuery.data.total} sản phẩm chính hãng từ ${brandQuery.data?.length ?? 0} thương hiệu, giao trong ngày.`
              : "Sản phẩm chính hãng, giá minh bạch, giao trong ngày."}
          </p>

          <form
            className="mt-10 flex max-w-xl items-stretch gap-2"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = keyword.trim();
              navigate(
                q
                  ? `/products?keyword=${encodeURIComponent(q)}`
                  : "/products",
              );
            }}
          >
            <div className="relative flex-1">
              <Search
                size={18}
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-paper/50"
                aria-hidden
              />
              <input
                className="input pl-11"
                placeholder="Tìm điện thoại, laptop, tai nghe…"
                aria-label="Tìm kiếm sản phẩm"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="invert"
              className="px-4"
              aria-label="Tìm kiếm"
              title="Tìm kiếm"
            >
              <Search size={18} aria-hidden />
            </Button>
          </form>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="eyebrow">Từ khóa nóng</span>
            {TRENDING_KEYWORDS.map((kw) => (
              <Link
                key={kw}
                to={`/products?keyword=${encodeURIComponent(kw)}`}
                className="badge transition-colors hover:text-accent"
              >
                {kw}
              </Link>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl px-6">
        <section className="mt-16" aria-labelledby="san-pham-moi">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="eyebrow">Vừa ra mắt</p>
              <h2
                id="san-pham-moi"
                className="mt-3 font-display text-2xl lg:text-3xl"
              >
                Sản phẩm mới nhất
              </h2>
            </div>
            <Link
              to="/products"
              className="eyebrow inline-flex items-center gap-2 text-accent"
            >
              Xem tất cả <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {newestQuery.isPending
              ? Array.from({ length: 4 }, (_, i) => (
                  <div
                    key={i}
                    className="card-hairline animate-pulse overflow-hidden"
                    aria-hidden
                  >
                    <div className="aspect-square bg-paper-emit" />
                    <div className="space-y-2 p-3">
                      <div className="h-3 w-2/3 rounded bg-paper-emit" />
                      <div className="h-4 w-4/5 rounded bg-paper-emit" />
                    </div>
                  </div>
                ))
              : newest.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
          </div>
        </section>

        <section className="mt-20" aria-labelledby="danh-muc">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="eyebrow">Duyệt nhanh</p>
              <h2
                id="danh-muc"
                className="mt-3 font-display text-2xl lg:text-3xl"
              >
                Danh mục
              </h2>
            </div>
            <Link
              to="/products"
              className="eyebrow inline-flex items-center gap-2 text-accent"
            >
              Xem tất cả <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {categoryQuery.data?.map((category) => (
              <Link
                key={category.id}
                to={`/products?categoryId=${category.id}`}
                className="card-hairline card-lift flex flex-col items-center gap-4 p-6 text-center"
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-paper-emit">
                  <ImageIcon
                    size={22}
                    strokeWidth={1.5}
                    className="text-ink-soft"
                    aria-hidden
                  />
                </span>
                <span className="font-display text-base leading-snug">
                  {pickName(category.translations) ?? `Danh mục ${category.id}`}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-20" aria-labelledby="thuong-hieu">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <p className="eyebrow">Chính hãng</p>
              <h2
                id="thuong-hieu"
                className="mt-3 font-display text-2xl lg:text-3xl"
              >
                Thương hiệu
              </h2>
            </div>
            <Link
              to="/products"
              className="eyebrow inline-flex items-center gap-2 text-accent"
            >
              Xem tất cả <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <div className="hairline-t mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
            {brandQuery.data?.map((brand, i) => (
              <Link
                key={brand.id}
                to={`/products?brandId=${brand.id}`}
                className={clsx(
                  "flex items-center justify-center p-6 font-display text-lg transition-colors hover:text-accent",
                  i % 2 === 1 && "hairline-l",
                  i > 1 && "hairline-t sm:border-t-0",
                  i > 1 && "lg:hairline-t",
                )}
              >
                {pickName(brand.translations) ?? `Brand ${brand.id}`}
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-20 pb-16" aria-labelledby="goi-y">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="eyebrow">Mỗi ngày</p>
              <h2 id="goi-y" className="mt-3 font-display text-2xl lg:text-3xl">
                Gợi ý hôm nay
              </h2>
            </div>
            <div
              className="flex flex-wrap gap-2"
              role="tablist"
              aria-label="Cách sắp xếp gợi ý"
            >
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={tab === t.key}
                  className={clsx(
                    "btn btn--sm",
                    tab === t.key ? "btn--primary" : "btn--ghost",
                  )}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {discoverQuery.isPending ? (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }, (_, i) => (
                <div
                  key={i}
                  className="card-hairline animate-pulse overflow-hidden"
                  aria-hidden
                >
                  <div className="aspect-square bg-paper-emit" />
                  <div className="space-y-2 p-4">
                    <div className="h-3 w-2/3 rounded bg-paper-emit" />
                    <div className="h-4 w-4/5 rounded bg-paper-emit" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <p className="mt-8 text-sm text-ink-soft">Chưa có sản phẩm.</p>
          ) : (
            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <Link to="/products">
              <Button variant="ghost">Khám phá toàn bộ sản phẩm</Button>
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
