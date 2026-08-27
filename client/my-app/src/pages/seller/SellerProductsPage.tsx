import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import {
  manageProductControllerRemove,
  useManageProductControllerFindAll,
} from '../../api/hooks';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { ProductImage } from '../../components/ProductImage';
import { formatVND, pickName } from '../../lib/format';

export function SellerProductsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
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
      toast.success('Đã xóa sản phẩm');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const products = productsQuery.data ?? [];
  const activeCount = products.filter((p) => p.isPublic).length;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="page-title">Sản phẩm của tôi</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {activeCount} sản phẩm đang bán
            {products.length - activeCount > 0 && (
              <span className="text-ink-soft/70">
                {' '}
                · {products.length - activeCount} ẩn
              </span>
            )}
          </p>
        </div>
        <Link to="/seller/products/new" className="btn btn--primary">
          <Plus size={16} aria-hidden />
          Thêm sản phẩm
        </Link>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg bg-white shadow-[var(--shadow-card)]">
        {productsQuery.isPending ? (
          <p className="p-10 text-sm text-ink-soft">Đang tải sản phẩm…</p>
        ) : products.length === 0 ? (
          <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
            <span className="period" aria-hidden />
            <p className="text-base font-bold text-ink">
              Chưa có sản phẩm nào
            </p>
            <p className="max-w-sm text-sm leading-relaxed text-ink-soft">
              Thêm sản phẩm đầu tiên để bắt đầu bán hàng trên sàn.
            </p>
            <Link to="/seller/products/new" className="btn btn--primary mt-1">
              <Plus size={16} aria-hidden />
              Thêm sản phẩm
            </Link>
          </div>
        ) : (
          <table className="tbl min-w-[52rem]">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th>Giá</th>
                <th>Kho</th>
                <th>Hiển thị</th>
                <th>Kiểm duyệt</th>
                <th className="text-right">Hành động</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const name = pickName(product.translations) ?? product.sku;
                const stock = product.skus.reduce(
                  (sum, sku) => sum + sku.stock,
                  0,
                );
                const lowStock = product.skus.some((sku) => sku.stock <= 5);
                return (
                  <tr key={product.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <ProductImage
                          alt=""
                          className="h-12 w-12 flex-shrink-0 rounded-md border border-line"
                        />
                        <div className="min-w-0">
                          <p className="max-w-56 truncate text-sm font-semibold text-ink">
                            {name}
                          </p>
                          <p className="tnum mt-0.5 text-xs text-ink-soft">
                            {product.sku}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="tnum text-sm font-bold text-accent">
                      {formatVND(product.virtualPrice)}
                    </td>
                    <td className="tnum text-sm text-ink">
                      {stock}
                      {lowStock && (
                        <span className="ml-2 rounded-sm bg-error/10 px-1.5 py-0.5 text-[10px] font-bold text-error">
                          SẮP HẾT
                        </span>
                      )}
                    </td>
                    <td>
                      {product.isPublic ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                          <Eye size={13} aria-hidden /> Đang hiển thị
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-ink-soft">
                          <EyeOff size={13} aria-hidden /> Đang ẩn
                        </span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          product.moderationStatus === 'APPROVED'
                            ? 'bg-green-100 text-green-700'
                            : product.moderationStatus === 'REJECTED'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-yellow-100 text-yellow-700'
                        }`}
                      >
                        {product.moderationStatus === 'APPROVED'
                          ? 'ĐÃ DUYỆT'
                          : product.moderationStatus === 'REJECTED'
                          ? 'TỪ CHỐI'
                          : 'CHỜ DUYỆT'}
                      </span>
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button
                          className="btn btn--ghost btn--sm"
                          onClick={() =>
                            navigate(`/seller/products/${product.id}/edit`)
                          }
                        >
                          <Pencil size={13} aria-hidden />
                          Sửa
                        </button>
                        <button
                          className="btn btn--ghost btn--sm text-error"
                          onClick={() =>
                            setDeleting({ id: product.id, name })
                          }
                        >
                          <Trash2 size={13} aria-hidden />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {deleting && (
        <Dialog
          open
          title="Xóa sản phẩm"
          onClose={() => setDeleting(null)}
        >
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Bạn chắc chắn muốn xóa{' '}
            <span className="font-semibold text-ink">{deleting.name}</span>?
            Sản phẩm sẽ bị ẩn khỏi cửa hàng.
          </p>
          <div className="mt-8 flex gap-3">
            <Button
              variant="ghost"
              wide
              onClick={() => setDeleting(null)}
            >
              Không, giữ lại
            </Button>
            <Button
              wide
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(deleting.id)}
            >
              Xóa
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
