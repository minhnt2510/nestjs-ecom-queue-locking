import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Check, X } from 'lucide-react';
import {
  manageWithdrawalControllerMarkPayout,
  manageWithdrawalControllerReview,
  useManageWithdrawalControllerFindAll,
  type ManageWithdrawalControllerFindAll200DataItem,
} from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { Dialog } from '../../../shared/ui/Dialog';
import { Pagination } from '../../../shared/components/Pagination';
import {
  formatDateTime,
  formatVND,
  withdrawalStatusClass,
  withdrawalStatusLabel,
} from '../../../shared/lib/format';

const PAGE_SIZE = 10;

const FILTERS = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'APPROVED', label: 'Chờ chuyển tiền' },
  { value: 'PAID', label: 'Đã chuyển' },
  { value: 'FAILED', label: 'Chuyển lỗi' },
  { value: 'REJECTED', label: 'Từ chối' },
];

type WithdrawalItem = ManageWithdrawalControllerFindAll200DataItem;

/** Danh sách lệnh rút cần làm mới sau mỗi thao tác. */
function useRefreshPayouts() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['/manage/withdrawals'] });
}

function ItemSummary({ item }: { item: WithdrawalItem }) {
  return (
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
  );
}

function ReviewDialog({
  item,
  action,
  onClose,
}: {
  item: WithdrawalItem;
  action: 'APPROVED' | 'REJECTED';
  onClose: () => void;
}) {
  const refresh = useRefreshPayouts();
  const [note, setNote] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      manageWithdrawalControllerReview(item.id, {
        status: action,
        ...(note.trim() ? { note: note.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success(action === 'APPROVED' ? 'Đã duyệt lệnh rút, ví shop đã bị trừ' : 'Đã từ chối lệnh rút');
      refresh();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate();
  };

  return (
    <Dialog open title={action === 'APPROVED' ? 'Duyệt lệnh rút tiền' : 'Từ chối lệnh rút tiền'} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <ItemSummary item={item} />
        {action === 'APPROVED' && (
          <p className="text-xs text-ink-soft">
            Duyệt sẽ trừ ví shop ngay. Sau đó đưa lệnh vào đợt chi và chuyển khoản; chuyển lỗi thì đánh dấu lỗi để trả lại ví.
          </p>
        )}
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

/** Kết quả chuyển tiền của một lệnh đã duyệt. */
function PayoutDialog({
  item,
  result,
  onClose,
}: {
  item: WithdrawalItem;
  result: 'PAID' | 'FAILED';
  onClose: () => void;
}) {
  const refresh = useRefreshPayouts();
  const [bankReference, setBankReference] = useState('');
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      manageWithdrawalControllerMarkPayout(item.id, {
        result,
        ...(result === 'PAID' && bankReference.trim() ? { bankReference: bankReference.trim() } : {}),
        ...(result === 'FAILED' ? { reason: reason.trim() } : {}),
      }),
    onSuccess: () => {
      toast.success(result === 'PAID' ? 'Đã đánh dấu đã chuyển tiền' : 'Đã đánh dấu chuyển lỗi, tiền đã trả lại ví shop');
      refresh();
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (result === 'FAILED' && !reason.trim()) {
      toast.error('Nhập lý do chuyển lỗi');
      return;
    }
    mutation.mutate();
  };

  return (
    <Dialog open title={result === 'PAID' ? 'Đánh dấu đã chuyển tiền' : 'Đánh dấu chuyển tiền lỗi'} onClose={onClose}>
      <form onSubmit={submit} className="mt-4 flex flex-col gap-3">
        <ItemSummary item={item} />
        {result === 'PAID' ? (
          <>
            <label className="field-label" htmlFor="payout-ref">
              Mã giao dịch ngân hàng (nên có)
            </label>
            <input
              id="payout-ref"
              className="input"
              value={bankReference}
              onChange={(e) => setBankReference(e.target.value)}
              placeholder="VD: FT26304123456789"
              maxLength={100}
              autoFocus
            />
          </>
        ) : (
          <>
            <p className="text-xs text-ink-soft">Số tiền sẽ được trả lại ví shop và shop nhận thông báo kiểm tra tài khoản nhận tiền.</p>
            <label className="field-label" htmlFor="payout-reason">
              Lý do
            </label>
            <textarea
              id="payout-reason"
              className="input min-h-20 resize-y"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Sai tên chủ tài khoản, tài khoản bị khóa…"
              maxLength={200}
              autoFocus
            />
          </>
        )}
        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="ghost" className="btn--sm" onClick={onClose}>
            Hủy
          </Button>
          <Button
            type="submit"
            className={result === 'FAILED' ? 'btn--sm text-error' : 'btn--sm'}
            variant={result === 'FAILED' ? 'ghost' : 'primary'}
            loading={mutation.isPending}
          >
            Xác nhận
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

export function AdminWithdrawalsPage() {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<{ item: WithdrawalItem; action: 'APPROVED' | 'REJECTED' } | null>(null);
  const [marking, setMarking] = useState<{ item: WithdrawalItem; result: 'PAID' | 'FAILED' } | null>(null);

  const withdrawalsQuery = useManageWithdrawalControllerFindAll(
    { status: filter, page: String(page), limit: String(PAGE_SIZE) },
    { query: { select: (res) => res.data } },
  );
  const withdrawals = withdrawalsQuery.data?.data ?? [];
  const totalPages = Math.max(1, Math.ceil((withdrawalsQuery.data?.total ?? 0) / PAGE_SIZE));

  return (
    <div>
      <div>
        <h1 className="page-title">Rút tiền</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Duyệt lệnh rút (trừ ví shop) → chuyển khoản → đánh dấu đã chuyển, hoặc chuyển lỗi để trả lại ví.
        </p>
      </div>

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
          <p className="rounded-lg bg-white p-10 text-sm text-ink-soft shadow-[var(--shadow-card)]">Đang tải…</p>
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
                      <p className="tnum text-base font-bold text-ink">{formatVND(w.amount)}</p>
                      <span className={`badge ${withdrawalStatusClass(w.status)}`}>{withdrawalStatusLabel(w.status)}</span>
                    </div>
                    <p className="mt-1 text-sm font-medium text-ink">
                      #{w.id} · {w.seller.name}
                      {w.seller.shopName ? <span className="ml-1 text-xs text-ink-soft">· {w.seller.shopName}</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {w.bankName} · {w.bankHolder} · {w.bankAccount}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {formatDateTime(w.createdAt)}
                      {w.note ? ` · ${w.note}` : ''}
                    </p>
                    {w.bankReference && <p className="mt-0.5 text-xs text-emerald-700">Mã GD {w.bankReference}</p>}
                    {w.failureReason && <p className="mt-0.5 text-xs text-error">Lỗi: {w.failureReason}</p>}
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
                  {w.status === 'APPROVED' && (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        className="rounded-md bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        onClick={() => setMarking({ item: w, result: 'PAID' })}
                      >
                        Đã chuyển
                      </button>
                      <button
                        type="button"
                        className="rounded-md bg-error/10 px-3 py-2 text-xs font-semibold text-error hover:bg-error/20"
                        onClick={() => setMarking({ item: w, result: 'FAILED' })}
                      >
                        Chuyển lỗi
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

      {reviewing && <ReviewDialog item={reviewing.item} action={reviewing.action} onClose={() => setReviewing(null)} />}
      {marking && <PayoutDialog item={marking.item} result={marking.result} onClose={() => setMarking(null)} />}
    </div>
  );
}
