import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import {
  manageWithdrawalControllerReview,
  useManageWithdrawalControllerFindAll,
  type ManageWithdrawalControllerFindAll200DataItem,
} from '../../api/hooks';
import { errorMessage } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Pagination } from '../../components/Pagination';
import {
  formatDateTime,
  formatVND,
  withdrawalStatusClass,
  withdrawalStatusLabel,
} from '../../lib/format';

const PAGE_SIZE = 10;

const FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Đã duyệt' },
  { value: 'REJECTED', label: 'Từ chối' },
];

function ReviewDialog({
  item,
  action,
  onClose,
}: {
  item: ManageWithdrawalControllerFindAll200DataItem;
  action: 'APPROVED' | 'REJECTED';
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      manageWithdrawalControllerReview(item.id, {
        status: action,
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success(action === 'APPROVED' ? 'Đã duyệt lệnh rút' : 'Đã từ chối lệnh rút');
      queryClient.invalidateQueries({ queryKey: ['/manage/withdrawals'] });
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog
      open
      title={action === 'APPROVED' ? 'Duyệt lệnh rút tiền' : 'Từ chối lệnh rút tiền'}
      onClose={onClose}
    >
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <div className="rounded-md bg-paper-emit p-3 text-sm">
          <p className="tnum font-bold text-ink">
            {formatVND(item.amount)}
            <span className="ml-2 font-normal text-ink-soft">
              {item.seller.name}
              {item.seller.shopName ? ` · ${item.seller.shopName}` : ''}
            </span>
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {item.bankName} · {item.bankHolder} · {item.bankAccount}
          </p>
        </div>
        <label className="field-label" htmlFor="review-note">
          Ghi chú {action === 'REJECTED' ? '(nên có)' : '(tùy chọn)'}
        </label>
        <textarea
          id="review-note"
          className="input min-h-20 resize-y"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={action === 'REJECTED' ? 'Lý do từ chối…' : 'Ghi chú khi duyệt…'}
          maxLength={200}
          autoFocus
        />
        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="ghost" className="btn--sm" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            className={action === 'REJECTED' ? 'btn--sm text-error' : 'btn--sm'}
            loading={mutation.isPending}
            variant={action === 'REJECTED' ? 'ghost' : 'primary'}
          >
            {action === 'APPROVED' ? 'Xác nhận duyệt' : 'Xác nhận từ chối'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdminWithdrawalsPage() {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<{
    item: ManageWithdrawalControllerFindAll200DataItem;
    action: 'APPROVED' | 'REJECTED';
  } | null>(null);

  const withdrawalsQuery = useManageWithdrawalControllerFindAll(
    { status: filter, page: String(page), limit: String(PAGE_SIZE) },
    { query: { select: (res) => res.data } },
  );
  const withdrawals = withdrawalsQuery.data?.data ?? [];
  const totalPages = Math.max(
    1,
    Math.ceil((withdrawalsQuery.data?.total ?? 0) / PAGE_SIZE),
  );

  return (
    <div>
      <div>
        <h1 className="page-title">Rút tiền</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Duyệt lệnh rút tiền của người bán — tiền trừ vào số dư ví khi duyệt.
        </p>
      </div>

      {/* filter tabs */}
      <div className="mt-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => {
              setFilter(f.value);
              setPage(1);
            }}
            className={clsx(
              'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
              filter === f.value
                ? 'border-accent bg-accent text-white'
                : 'border-line-strong bg-white text-ink-soft hover:text-ink',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {withdrawalsQuery.isPending ? (
          <p className="rounded-lg bg-white p-10 text-sm text-ink-soft shadow-[var(--shadow-card)]">
            Đang tải…
          </p>
        ) : withdrawals.length === 0 ? (
          <div className="rounded-lg bg-white px-6 py-16 text-center shadow-[var(--shadow-card)]">
            <p className="text-base font-bold text-ink">Không có lệnh rút nào</p>
            <p className="mt-1 text-sm text-ink-soft">
              {filter ? 'Chưa có lệnh nào ở trạng thái này.' : 'Khi người bán gửi lệnh rút, chúng sẽ hiện ở đây.'}
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3">
            {withdrawals.map((w) => (
              <li key={w.id} className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="tnum text-base font-bold text-ink">
                        {formatVND(w.amount)}
                      </p>
                      <span className={`badge ${withdrawalStatusClass(w.status)}`}>
                        {withdrawalStatusLabel(w.status)}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-ink">
                      {w.seller.name}
                      {w.seller.shopName ? (
                        <span className="ml-1 text-xs text-ink-soft">
                          · {w.seller.shopName}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {w.bankName} · {w.bankHolder} · {w.bankAccount}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {formatDateTime(w.createdAt)}
                      {w.note ? ` · ${w.note}` : ''}
                    </p>
                  </div>
                  {w.status === 'PENDING' && (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-md bg-accent px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-strong"
                        onClick={() => setReviewing({ item: w, action: 'APPROVED' })}
                      >
                        <Check size={13} aria-hidden /> Duyệt
                      </button>
                      <button
                        type="button"
                        className="inline-flex items-center gap-1 rounded-md bg-error/10 px-3 py-2 text-xs font-semibold text-error transition-colors hover:bg-error/20"
                        onClick={() => setReviewing({ item: w, action: 'REJECTED' })}
                      >
                        <X size={13} aria-hidden /> Từ chối
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onPage={setPage} />}

      {reviewing && (
        <ReviewDialog
          item={reviewing.item}
          action={reviewing.action}
          onClose={() => setReviewing(null)}
        />
      )}
    </div>
  );
}
