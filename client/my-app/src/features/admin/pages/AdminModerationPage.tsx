import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { CheckCircle, XCircle } from 'lucide-react';
import axios from 'axios';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';

type Product = {
  id: number;
  isPublic: boolean;
  moderationStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  /** A2.5: phiên bản nội dung Admin đang xem; duyệt gửi kèm để chặn duyệt bản cũ */
  contentVersion?: number;
  createdById?: number | null;
  translations?: { name: string }[];
  brand?: { translations?: { name: string }[] };
};

type Tab = 'all' | 'PENDING' | 'APPROVED' | 'REJECTED';
// Separate cache shape from the generated product hooks, which store Axios responses.
const PRODUCTS_QUERY_KEY = ['admin', 'moderation', 'products'] as const;

const getProducts = (): Promise<Product[]> =>
  axios.get('/manage/products').then((r) => r.data?.data ?? r.data ?? []);

const moderateProduct = (id: number, status: 'APPROVED' | 'REJECTED', contentVersion: number, note?: string) =>
  axios.patch(`/manage/products/${id}/moderate`, { status, contentVersion, ...(note ? { note } : {}) }).then((r) => r.data);

export function AdminModerationPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('PENDING');
  const [confirm, setConfirm] = useState<{ id: number; name: string; action: 'APPROVED' | 'REJECTED'; contentVersion: number } | null>(null);
  const [note, setNote] = useState('');

  const { data: products = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: PRODUCTS_QUERY_KEY,
    queryFn: getProducts,
  });

  const mutation = useMutation({
    mutationFn: ({ id, status, contentVersion }: { id: number; status: 'APPROVED' | 'REJECTED'; contentVersion: number }) =>
      moderateProduct(id, status, contentVersion, status === 'REJECTED' ? note.trim() : undefined),
    onSuccess: (_, { status }) => {
      toast.success(status === 'APPROVED' ? 'Đã duyệt sản phẩm' : 'Đã từ chối sản phẩm');
      void queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: ['/manage/products'] });
      setConfirm(null);
      setNote('');
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      // 409: seller vừa sửa nội dung — tải lại để Admin xem bản mới
      if (axios.isAxiosError(err) && err.response?.status === 409) {
        void queryClient.invalidateQueries({ queryKey: PRODUCTS_QUERY_KEY });
        setConfirm(null);
      }
    },
  });

  const filtered = products.filter((p) => {
    if (tab === 'all') return true;
    return p.moderationStatus === tab;
  });

  const getName = (p: Product) =>
    p.translations?.[0]?.name ?? `Sản phẩm #${p.id}`;

  const TABS: { key: Tab; label: string }[] = [
    { key: 'PENDING', label: 'Chờ duyệt' },
    { key: 'APPROVED', label: 'Đã duyệt' },
    { key: 'REJECTED', label: 'Từ chối' },
    { key: 'all', label: 'Tất cả' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Kiểm duyệt sản phẩm</h1>
        <p className="mt-1 text-sm text-ink-soft">Duyệt hoặc từ chối listing của seller</p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-paper-emit">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={clsx(
              'px-4 py-2 text-sm font-medium transition-colors',
              tab === key
                ? 'border-b-2 border-accent text-accent'
                : 'text-ink-soft hover:text-ink',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center text-ink-soft">Đang tải...</div>
      ) : isError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-white p-6">
          <p className="text-sm text-error">Không tải được danh sách sản phẩm. {errorMessage(error)}</p>
          <Button variant="ghost" className="mt-3 btn--sm" onClick={() => void refetch()}>Thử lại</Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center text-ink-soft shadow-[var(--shadow-card)]">
          Không có sản phẩm nào
        </div>
      ) : (
        <div className="rounded-xl bg-white shadow-[var(--shadow-card)] overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-paper-emit">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">ID</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Tên sản phẩm</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Seller ID</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Phiên bản</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Trạng thái</th>
                <th className="px-4 py-3 text-right font-medium text-ink-soft">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-emit">
              {filtered.map((p) => (
                <tr key={p.id} className="hover:bg-paper-emit/50 transition-colors">
                  <td className="px-4 py-3 text-ink-soft">#{p.id}</td>
                  <td className="px-4 py-3 font-medium text-ink">{getName(p)}</td>
                  <td className="px-4 py-3 text-ink-soft">{p.createdById ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-soft">v{p.contentVersion ?? 1}</td>
                  <td className="px-4 py-3">
                    <span
                      className={clsx(
                        'rounded-full px-2.5 py-0.5 text-xs font-medium',
                        p.moderationStatus === 'APPROVED'
                          ? 'bg-green-50 text-green-700'
                          : p.moderationStatus === 'REJECTED'
                          ? 'bg-red-50 text-red-700'
                          : 'bg-yellow-50 text-yellow-700'
                      )}
                    >
                      {p.moderationStatus === 'APPROVED'
                        ? 'Đã duyệt'
                        : p.moderationStatus === 'REJECTED'
                        ? 'Từ chối'
                        : 'Chờ duyệt'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {p.moderationStatus !== 'APPROVED' && (
                        <Button
                          className="btn--sm flex items-center gap-1 bg-green-600 text-white hover:bg-green-700"
                          disabled={mutation.isPending}
                          onClick={() => setConfirm({ id: p.id, name: getName(p), action: 'APPROVED', contentVersion: p.contentVersion ?? 1 })}
                        >
                          <CheckCircle size={13} />
                          Duyệt
                        </Button>
                      )}
                      {p.moderationStatus !== 'REJECTED' && (
                        <Button
                          variant="ghost"
                          className="btn--sm flex items-center gap-1 text-error"
                          disabled={mutation.isPending}
                          onClick={() => setConfirm({ id: p.id, name: getName(p), action: 'REJECTED', contentVersion: p.contentVersion ?? 1 })}
                        >
                          <XCircle size={13} />
                          Từ chối
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirm dialog */}
      {confirm && (
        <Dialog
          open
          onClose={() => { if (!mutation.isPending) setConfirm(null); }}
          title={confirm.action === 'APPROVED' ? 'Duyệt sản phẩm' : 'Từ chối sản phẩm'}
        >
          <div className="space-y-4">
            <p className="text-sm text-ink">
              {confirm.action === 'APPROVED'
                ? `Duyệt phiên bản v${confirm.contentVersion} của "${confirm.name}"? Sản phẩm chỉ hiển thị công khai khi shop bật đăng bán.`
                : `Từ chối phiên bản v${confirm.contentVersion} của "${confirm.name}"?`}
            </p>
            {confirm.action === 'REJECTED' && (
              <label className="block text-sm">
                <span className="mb-1 block text-ink-soft">Lý do gửi cho shop (không bắt buộc)</span>
                <textarea className="input w-full" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" className="btn--sm" disabled={mutation.isPending} onClick={() => setConfirm(null)}>
                Hủy
              </Button>
              <Button
                className={clsx(
                  'btn--sm',
                  confirm.action === 'APPROVED'
                    ? 'bg-green-600 text-white hover:bg-green-700'
                    : 'text-error',
                )}
                variant={confirm.action === 'REJECTED' ? 'ghost' : 'primary'}
                onClick={() => mutation.mutate({ id: confirm.id, status: confirm.action, contentVersion: confirm.contentVersion })}
                loading={mutation.isPending}
              >
                Xác nhận
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
