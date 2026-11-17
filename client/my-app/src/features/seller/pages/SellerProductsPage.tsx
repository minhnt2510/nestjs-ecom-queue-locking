import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Pencil,
  Plus,
  Trash2,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Package,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import { errorMessage } from '../../auth/lib/AuthContext';
import {
  manageProductControllerRemove,
  useManageProductControllerFindAll,
} from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { ProductImage } from '../../../shared/components/ProductImage';
import { formatVND, imageUrl, pickName } from '../../../shared/lib/format';

type FilterTab = 'all' | 'public' | 'hidden' | 'low_stock' | 'pending';

export function SellerProductsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState<FilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const productsQuery = useManageProductControllerFindAll({
    query: { select: (res) => res.data },
  });

  const [deleting, setDeleting] = useState<{
    id: number;
    name: string;
  } | null>(null);

  const deleteMutation = useMutation({
    mutationFn: (id: number) => manageProductControllerRemove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/manage/products'] });
      setDeleting(null);
      toast.success('Đã xóa sản phẩm thành công');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const products = productsQuery.data ?? [];

  // Filter calculations
  const activeCount = products.filter((p) => p.isPublic).length;
  const hiddenCount = products.length - activeCount;
  const lowStockCount = products.filter((p) =>
    p.skus.some((s) => s.stock <= 5),
  ).length;
  const pendingCount = products.filter(
    (p) => p.moderationStatus === 'PENDING',
  ).length;

  // Filter logic
  const filteredProducts = products.filter((p) => {
    const name = pickName(p.translations) ?? p.sku;
    const matchesSearch =
      name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sku.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(p.id).includes(searchQuery);

    if (!matchesSearch) return false;

    if (tab === 'public') return p.isPublic;
    if (tab === 'hidden') return !p.isPublic;
    if (tab === 'low_stock') return p.skus.some((s) => s.stock <= 5);
    if (tab === 'pending') return p.moderationStatus === 'PENDING';

    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-12">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 border-b border-line pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-ink">
            <span className="inline-block h-5 w-2 rounded-full bg-accent" />
            Quản lý Sản phẩm Cửa hàng
          </h1>
          <p className="mt-1 text-xs text-ink-soft">
            Quản lý danh sách sản phẩm, giá bán, tồn kho & kiểm soát trạng thái hiển thị
          </p>
        </div>

        <Link
          to="/seller/products/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:bg-accent-strong hover:shadow-md shrink-0"
        >
          <Plus size={15} aria-hidden />
          <span>Thêm sản phẩm mới</span>
        </Link>
      </div>

      {/* Main Table Card */}
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
        {/* Filter Tabs & Search Header */}
        <div className="flex flex-col gap-3 border-b border-line bg-stone-50/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: `Tất cả (${products.length})` },
                { id: 'public', label: `Đang bán (${activeCount})` },
                { id: 'hidden', label: `Đã ẩn (${hiddenCount})` },
                { id: 'low_stock', label: `Sắp hết hàng (${lowStockCount})` },
                { id: 'pending', label: `Chờ duyệt (${pendingCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={clsx(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold transition-all',
                  tab === t.id
                    ? 'bg-accent text-white shadow-2xs'
                    : 'text-ink-soft hover:bg-white hover:text-ink',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative min-w-0 sm:w-64">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft shrink-0"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên sản phẩm, SKU…"
              className="w-full h-8 rounded-xl border border-line bg-white py-1.5 pl-9 pr-8 text-xs font-medium text-ink placeholder:text-ink-soft outline-none focus:border-accent shadow-2xs"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Product Table */}
        {productsQuery.isPending ? (
          <div className="p-12 text-center text-xs font-medium text-ink-soft">
            Đang tải danh sách sản phẩm…
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
            <div className="grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-ink-soft">
              <Package size={24} />
            </div>
            <p className="text-sm font-bold text-ink">
              {searchQuery ? 'Không tìm thấy sản phẩm phù hợp' : 'Chưa có sản phẩm nào'}
            </p>
            <p className="max-w-xs text-xs text-ink-soft">
              {searchQuery
                ? 'Thử tìm kiếm với từ khóa khác hoặc xóa bộ lọc tìm kiếm'
                : 'Đăng bán sản phẩm đầu tiên để bắt đầu kinh doanh ngay trên sàn.'}
            </p>
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-1 text-xs font-bold text-accent hover:underline"
              >
                Xóa tìm kiếm
              </button>
            ) : (
              <Link
                to="/seller/products/new"
                className="mt-1 inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white shadow-xs"
              >
                <Plus size={15} /> Thêm sản phẩm ngay
              </Link>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-stone-50/90 text-ink-soft/80 text-[11px] font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3 text-left font-semibold">Sản phẩm</th>
                  <th className="px-4 py-3 text-left font-semibold w-36">Giá bán</th>
                  <th className="px-4 py-3 text-center font-semibold w-24">Kho</th>
                  <th className="px-4 py-3 text-left font-semibold w-28">Hiển thị</th>
                  <th className="px-4 py-3 text-left font-semibold w-32">Kiểm duyệt</th>
                  <th className="px-4 py-3 text-right font-semibold w-28">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {filteredProducts.map((product) => {
                  const name = pickName(product.translations) ?? product.sku;
                  const stock = product.skus.reduce(
                    (sum, sku) => sum + sku.stock,
                    0,
                  );
                  const lowStock = product.skus.some((sku) => sku.stock <= 5);
                  const firstImage = product.skus
                    .flatMap((s) => Array.isArray(s.images) ? s.images : [])
                    .find((image): image is string => typeof image === 'string' && image.length > 0);

                  return (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-stone-50/60"
                    >
                      {/* Product Name & Thumbnail */}
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-center gap-3 min-w-[240px]">
                          <ProductImage
                            src={imageUrl(firstImage)}
                            alt={name}
                            className="h-10 w-10 flex-shrink-0 rounded-lg border border-line object-cover bg-stone-50 shadow-2xs"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-ink text-xs line-clamp-1 hover:text-accent transition-colors" title={name}>
                              {name}
                            </p>
                            <p className="text-[11px] text-ink-soft/70 font-mono mt-0.5 tracking-tight truncate">
                              SKU: {product.sku}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Price */}
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        <div className="font-bold text-ink text-xs tracking-tight tabular-nums">
                          {formatVND(product.virtualPrice)}
                        </div>
                        {product.skus.length > 1 ? (
                          <div className="text-[11px] text-ink-soft mt-0.5">
                            {product.skus.length} biến thể
                          </div>
                        ) : (
                          <div className="text-[11px] text-transparent select-none mt-0.5">
                            1 biến thể
                          </div>
                        )}
                      </td>

                      {/* Stock */}
                      <td className="px-4 py-3 align-middle text-center whitespace-nowrap">
                        {stock <= 0 ? (
                          <span className="inline-flex items-center justify-center min-w-[36px] h-6 px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold text-rose-700 bg-rose-50 border border-rose-200/80 tabular-nums">
                            0
                          </span>
                        ) : lowStock ? (
                          <span className="inline-flex items-center justify-center min-w-[36px] h-6 px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold text-amber-800 bg-amber-50 border border-amber-300/80 shadow-2xs tabular-nums" title="Sắp hết hàng (≤ 5)">
                            {stock}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center min-w-[36px] h-6 px-2.5 py-0.5 rounded-lg text-xs font-mono font-semibold text-ink-soft bg-stone-100 border border-stone-200/60 tabular-nums">
                            {stock}
                          </span>
                        )}
                      </td>

                      {/* Public Toggle Status */}
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        {product.isPublic ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50/80 border border-emerald-200/60 px-2.5 py-1 rounded-full">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Hiển thị
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600 bg-stone-100 border border-stone-200 px-2.5 py-1 rounded-full">
                            <span className="h-1.5 w-1.5 rounded-full bg-stone-400" />
                            Đã ẩn
                          </span>
                        )}
                      </td>

                      {/* Moderation Status */}
                      <td className="px-4 py-3 align-middle whitespace-nowrap">
                        {product.moderationStatus === 'APPROVED' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <CheckCircle2 size={13} className="text-emerald-600" /> Đã duyệt
                          </span>
                        ) : product.moderationStatus === 'REJECTED' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                            <XCircle size={13} className="text-rose-600" /> Từ chối
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <Clock size={13} className="text-amber-600" /> Chờ duyệt
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 align-middle text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink hover:border-accent hover:text-accent hover:bg-accent-soft/30 transition-all shadow-2xs"
                            onClick={() =>
                              navigate(`/seller/products/${product.id}/edit`)
                            }
                          >
                            <Pencil size={12} />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            className="inline-flex items-center justify-center p-1.5 rounded-lg text-ink-soft hover:bg-rose-50 hover:text-rose-600 transition-colors"
                            title="Xóa sản phẩm"
                            onClick={() =>
                              setDeleting({ id: product.id, name })
                            }
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Table Footer */}
        <div className="border-t border-line bg-stone-50/50 px-4 py-2.5 text-xs text-ink-soft flex items-center justify-between">
          <span>
            Hiển thị <strong className="text-ink">{filteredProducts.length}</strong> / {products.length} sản phẩm
          </span>
          <span className="text-[11px]">
            Tự động đồng bộ với hệ thống kho hàng
          </span>
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      {deleting && (
        <Dialog
          open
          title="Xóa sản phẩm khỏi Cửa hàng"
          onClose={() => setDeleting(null)}
        >
          <div className="p-1">
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              Bạn có chắc chắn muốn xóa sản phẩm{' '}
              <strong className="text-ink">{deleting.name}</strong>?
              Sản phẩm sẽ bị gỡ bỏ khỏi cửa hàng và chuyển vào danh mục lưu trữ.
            </p>
            <div className="mt-6 flex justify-end gap-2.5">
              <Button
                variant="ghost"
                onClick={() => setDeleting(null)}
              >
                Hủy bỏ
              </Button>
              <Button
                loading={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleting.id)}
              >
                Xóa sản phẩm
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
