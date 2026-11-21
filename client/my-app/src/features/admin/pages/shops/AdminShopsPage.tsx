import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Lock, Unlock } from 'lucide-react';
import axios from 'axios';
import { useUserControllerFindAll } from '@/api/hooks';
import type { UserControllerFindAll200Item } from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { SellerApplicationsPanel } from '@/features/admin/components/shops/SellerApplicationsPanel';

type User = UserControllerFindAll200Item;

const patchBlock = (id: number, block: boolean) =>
  axios.patch(`/users/${id}/block`, { block }).then((r) => r.data);

export function AdminShopsPage() {
  const [params] = useSearchParams();
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState<{ user: User; block: boolean } | null>(null);

  const { data: users = [], isLoading } = useUserControllerFindAll({
    query: {
      select: (res) => res.data ?? [],
    },
  });

  // Chỉ seller
  const sellers = (users as User[]).filter((u) => u.role === 'SELLER');

  const mutation = useMutation({
    mutationFn: ({ id, block }: { id: number; block: boolean }) =>
      patchBlock(id, block),
    onSuccess: (_, { block }) => {
      toast.success(block ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản');
      queryClient.invalidateQueries({ queryKey: ['/users'] });
      setConfirm(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const [searchTerm, setSearchTerm] = useState(params.get('q') ?? '');
  const filteredSellers = sellers.filter((u) => {
    const term = searchTerm.toLowerCase();
    const shopName = (u.shopName || '').toLowerCase();
    const name = (u.name || '').toLowerCase();
    const email = (u.email || '').toLowerCase();
    return String(u.id).includes(term) || shopName.includes(term) || name.includes(term) || email.includes(term);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Quản lý Shops</h1>
        <p className="mt-1 text-sm text-ink-soft">Duyệt hồ sơ mở shop, xem và khóa/mở khóa tài khoản Seller</p>
      </div>

      <SellerApplicationsPanel />

      <div className="flex justify-end">
        <input
          type="text"
          className="w-full max-w-sm rounded-lg border border-border bg-white px-4 py-2 text-sm text-ink outline-none transition-all placeholder:text-ink-soft focus:border-accent focus:ring-1 focus:ring-accent"
          placeholder="Tìm kiếm theo tên shop, tên, email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex h-40 items-center justify-center text-ink-soft">Đang tải...</div>
      ) : filteredSellers.length === 0 ? (
        <div className="rounded-xl bg-white p-8 text-center text-ink-soft shadow-[var(--shadow-card)]">
          {searchTerm ? 'Không tìm thấy kết quả phù hợp' : 'Chưa có tài khoản Seller nào'}
        </div>
      ) : (
        <div className="rounded-xl bg-white shadow-[var(--shadow-card)] overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-paper-emit">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">ID</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Tên shop</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Email</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Tên</th>
                <th className="px-4 py-3 text-left font-medium text-ink-soft">Trạng thái</th>
                <th className="px-4 py-3 text-right font-medium text-ink-soft">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-paper-emit">
              {filteredSellers.map((u) => {
                const isBlocked = u.status === 'BLOCKED';
                return (
                  <tr key={u.id} className="hover:bg-paper-emit/50 transition-colors">
                    <td className="px-4 py-3 text-ink-soft">#{u.id}</td>
                    <td className="px-4 py-3 font-medium text-ink">
                      {u.shopName || <span className="text-ink-soft italic">Chưa đặt tên</span>}
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{u.email}</td>
                    <td className="px-4 py-3 text-ink">{u.name}</td>
                    <td className="px-4 py-3">
                      <span
                        className={clsx(
                          'rounded-full px-2.5 py-0.5 text-xs font-medium',
                          isBlocked
                            ? 'bg-accent-soft text-accent'
                            : 'bg-success/10 text-success',
                        )}
                      >
                        {isBlocked ? 'Đã khóa' : 'Hoạt động'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          className={clsx('btn--sm flex items-center gap-1', !isBlocked && 'text-error')}
                          onClick={() => setConfirm({ user: u, block: !isBlocked })}
                        >
                          {isBlocked ? (
                            <><Unlock size={13} /> Mở khóa</>
                          ) : (
                            <><Lock size={13} /> Khóa</>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Confirm dialog */}
      {confirm && (
        <Dialog
          open
          onClose={() => setConfirm(null)}
          title={confirm.block ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
        >
          <div className="space-y-4">
            <p className="text-sm text-ink">
              {confirm.block
                ? `Bạn có chắc muốn khóa tài khoản của "${confirm.user.name}" (${confirm.user.email})? Seller sẽ không thể đăng nhập.`
                : `Bạn có chắc muốn mở khóa tài khoản của "${confirm.user.name}"?`}
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" className="btn--sm" onClick={() => setConfirm(null)}>
                Hủy
              </Button>
              <Button
                variant={confirm.block ? 'ghost' : 'primary'}
                className={clsx('btn--sm', confirm.block && 'text-error')}
                onClick={() => mutation.mutate({ id: confirm.user.id, block: confirm.block })}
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

