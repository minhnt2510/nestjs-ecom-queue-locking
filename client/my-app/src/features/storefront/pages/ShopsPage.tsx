import { useMemo, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowRight, Package, Search, Store, Users, X } from 'lucide-react';
import { useProductControllerFindAll } from '@/api/hooks';
import { ProductImage } from '@/components/common/ProductImage';
import { useExploreSellers, type ExploreSellerItem } from '@/features/feed/api/feed';
import { FollowButton } from '@/features/feed/components/FollowButton';
import { formatVND, imageUrl } from '@/utils/format';
import { tr } from '@/lib/i18n';

type SortKey = 'followers' | 'products' | 'name';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'followers', label: tr('storefront.nhieu_nguoi_theo_doi') },
  { key: 'products', label: tr('storefront.nhieu_san_pham') },
  { key: 'name', label: tr('storefront.ten_a_z') },
];

/** 4 sản phẩm mới nhất của gian hàng, bấm vào là xem chi tiết sản phẩm. */
function ShopProducts({ sellerId }: { sellerId: number }) {
  const { data, isPending } = useProductControllerFindAll(
    { sellerId, page: 1, limit: 4, sortBy: 'createdAt', order: 'desc' },
    { query: { select: (res) => res.data } },
  );
  const products = data?.data ?? [];

  if (isPending) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="aspect-square animate-pulse rounded-lg bg-paper-emit" />
        ))}
      </div>
    );
  }
  if (products.length === 0) {
    return (
      <div className="grid h-full min-h-28 place-items-center rounded-lg border border-dashed border-line text-xs text-ink-soft">
        {tr('storefront.gian_hang_chua_dang_san_pham')}
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {products.map((p) => (
        <Link key={p.id} to={`/products/${p.id}`} className="group/item block">
          <div className="aspect-square overflow-hidden rounded-lg bg-paper-emit">
            <ProductImage
              src={p.skus.find((k) => k.image)?.image ?? undefined}
              alt={p.name}
              className="h-full w-full transition-transform duration-300 group-hover/item:scale-105"
            />
          </div>
          <p className="mt-1.5 line-clamp-1 text-xs text-ink group-hover/item:text-accent">{p.name}</p>
          <p className="text-xs font-bold text-accent">{formatVND(p.price)}</p>
        </Link>
      ))}
    </div>
  );
}

/** Một gian hàng: thông tin và nút theo dõi bên trái, sản phẩm tiêu biểu bên phải. */
function ShopRow({ seller }: { seller: ExploreSellerItem }) {
  const shopName = seller.shop?.name || seller.name;
  const logo = imageUrl(seller.shop?.logo || seller.avatar);

  return (
    <article className="grid gap-5 rounded-2xl border border-line/50 bg-white p-5 transition-colors hover:border-accent/30 lg:grid-cols-[320px_1fr]">
      <div className="flex flex-col">
        <div className="flex items-start gap-3">
          <Link
            to={`/shop/${seller.id}`}
            className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-line bg-paper"
          >
            {logo ? (
              <img src={logo} alt={shopName} className="h-full w-full object-cover" />
            ) : (
              <span className="grid h-full w-full place-items-center text-accent">
                <Store size={22} aria-hidden />
              </span>
            )}
          </Link>
          <div className="min-w-0">
            <Link to={`/shop/${seller.id}`} className="block truncate text-base font-bold text-ink hover:text-accent">
              {shopName}
            </Link>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
              <span className="inline-flex items-center gap-1">
                <Package size={13} aria-hidden /> {seller._count.products} {tr('storefront.san_pham')}
              </span>
              <span className="inline-flex items-center gap-1">
                <Users size={13} aria-hidden /> {seller._count.followers} {tr('storefront.nguoi_theo_doi_2')}
              </span>
            </div>
          </div>
        </div>
        <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-soft">
          {seller.shop?.description || tr('storefront.gian_hang_da_duoc_san_duyet')}
        </p>
        <div className="mt-auto flex items-center gap-2 pt-4">
          <FollowButton sellerId={seller.id} initialFollowing={seller.isFollowing} size="sm" />
          <Link
            to={`/shop/${seller.id}`}
            className="inline-flex items-center gap-1 rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
          >
            {tr('storefront.vao_gian_hang')} <ArrowRight size={13} aria-hidden />
          </Link>
        </div>
      </div>
      <ShopProducts sellerId={seller.id} />
    </article>
  );
}

/** Gian Hàng: danh sách gian hàng trên sàn, mỗi gian hàng kèm sản phẩm tiêu biểu. */
export function ShopsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const keyword = searchParams.get('keyword') ?? '';
  const [input, setInput] = useState(keyword);
  const [sort, setSort] = useState<SortKey>('followers');
  const { data: sellers = [], isLoading } = useExploreSellers(keyword || undefined);

  const sorted = useMemo(() => {
    // Không tìm kiếm thì chỉ hiện gian hàng đã có sản phẩm; tìm theo tên thì hiện đủ.
    const list = keyword ? [...sellers] : sellers.filter((s) => s._count.products > 0);
    if (sort === 'followers') list.sort((a, b) => b._count.followers - a._count.followers);
    if (sort === 'products') list.sort((a, b) => b._count.products - a._count.products);
    if (sort === 'name')
      list.sort((a, b) => (a.shop?.name || a.name).localeCompare(b.shop?.name || b.name, 'vi'));
    return list;
  }, [sellers, sort, keyword]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    setSearchParams(q ? { keyword: q } : {});
  };

  return (
    <div className="min-h-screen bg-body-bg pb-12">
      <div className="mx-auto max-w-7xl px-4 pt-8">
        <header className="flex flex-col gap-4 rounded-2xl border border-line/50 bg-white px-6 py-6 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="page-title">{tr('storefront.gian_hang')}</h1>
            <p className="mt-1 text-sm text-ink-soft">
              {tr('storefront.cac_gian_hang_da_duoc_san')}
            </p>
          </div>
          <form
            onSubmit={submit}
            className="flex w-full items-center gap-2 rounded-xl border-2 border-line-strong bg-white p-1 transition-colors focus-within:border-accent md:w-96"
          >
            <Search size={16} className="ml-2 shrink-0 text-ink-soft" aria-hidden />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={tr('storefront.tim_gian_hang_theo_ten')}
              aria-label={tr('storefront.tim_gian_hang')}
              className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2 text-sm input-bare outline-none"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg bg-accent px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-accent-strong"
            >
              {tr('storefront.tim')}
            </button>
          </form>
        </header>

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink">
            {isLoading ? tr('storefront.dang_tai') : keyword ? tr('storefront.ket_qua_cho', { length: sorted.length, keyword: keyword }) : tr('storefront.gian_hang_2', { length: sorted.length })}
          </span>
          {keyword && (
            <button
              type="button"
              onClick={() => {
                setInput('');
                setSearchParams({});
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              <X size={13} aria-hidden /> {tr('storefront.xoa_tim_kiem')}
            </button>
          )}
          <div className="ml-auto flex items-center gap-1">
            {SORTS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => setSort(s.key)}
                className={clsx(
                  'rounded-full px-3 py-1.5 text-xs font-semibold transition-colors',
                  sort === s.key ? 'bg-ink text-white' : 'text-ink hover:bg-paper-emit',
                )}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {isLoading ? (
            [0, 1, 2].map((i) => <div key={i} className="h-52 animate-pulse rounded-2xl bg-white" />)
          ) : sorted.length === 0 ? (
            <div className="rounded-2xl border border-line/50 bg-white p-14 text-center">
              <Store size={36} className="mx-auto text-ink-soft/40" aria-hidden />
              <p className="mt-2 font-semibold text-ink">{tr('storefront.khong_tim_thay_gian_hang')}</p>
              <p className="mt-1 text-sm text-ink-soft">{tr('storefront.thu_tim_voi_ten_khac')}</p>
            </div>
          ) : (
            sorted.map((seller) => <ShopRow key={seller.id} seller={seller} />)
          )}
        </div>
      </div>
    </div>
  );
}
