import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import clsx from 'clsx';
import { Check, Download, Layers, Send, X } from 'lucide-react';
import {
  manageWithdrawalControllerCompleteBatch,
  manageWithdrawalControllerCreateBatch,
  manageWithdrawalControllerExportBatch,
  manageWithdrawalControllerMarkPayout,
  manageWithdrawalControllerReview,
  useManageWithdrawalControllerBatch,
  useManageWithdrawalControllerBatches,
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
  { value: 'APPROVED', label: 'Chờ chuyển tiền' },
  { value: 'PAID', label: 'Đã chuyển' },
  { value: 'FAILED', label: 'Chuyển lỗi' },
  { value: 'REJECTED', label: 'Từ chối' },
];

type WithdrawalItem = ManageWithdrawalControllerFindAll200DataItem;

/** Mọi danh sách liên quan rút tiền (lệnh rút và đợt chi) cần làm mới sau mỗi thao tác. */
function useRefreshPayouts() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['/manage/withdrawals'] });
    queryClient.invalidateQueries({ queryKey: ['/manage/withdrawals/batches'] });
    queryClient.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith('/manage/withdrawals/batches/') });
  };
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

function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Chi tiết một đợt chi: xuất file chuyển khoản, đánh dấu từng lệnh, hoàn tất cả đợt. */
function BatchDialog({ batchId, onClose }: { batchId: number; onClose: () => void }) {
  const refresh = useRefreshPayouts();
  const batchQuery = useManageWithdrawalControllerBatch(batchId, { query: { select: (res) => res.data } });
  const batch = batchQuery.data;
  const [bankReference, setBankReference] = useState('');
  const [marking, setMarking] = useState<{ item: WithdrawalItem; result: 'PAID' | 'FAILED' } | null>(null);

  const exportMutation = useMutation({
    mutationFn: () => manageWithdrawalControllerExportBatch(batchId),
    onSuccess: (res) => {
      if (!res.data.rows) {
        toast.info('Đợt chi không còn lệnh nào chờ chuyển');
        return;
      }
      downloadCsv(res.data.filename, res.data.csv);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      manageWithdrawalControllerCompleteBatch(batchId, bankReference.trim() ? { bankReference: bankReference.trim() } : {}),
    onSuccess: () => {
      toast.success('Đã hoàn tất đợt chi, shop đã nhận thông báo');
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const waiting = batch?.items.filter((w) => w.status === 'APPROVED') ?? [];

  return (
    <Dialog open title={`Đợt chi #${batchId}`} onClose={onClose} maxWidth="max-w-2xl">
      {batchQuery.isPending || !batch ? (
        <p className="mt-4 text-sm text-ink-soft">Đang tải…</p>
      ) : (
        <div className="mt-4 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div>
              <p className="text-xs text-ink-soft">Tổng tiền</p>
              <p className="tnum font-bold text-ink">{formatVND(batch.totalAmount)}</p>
            </div>
            <div>
              <p className="text-xs text-ink-soft">Số lệnh</p>
              <p className="tnum font-bold text-ink">{batch.itemCount}</p>
            </div>
            <div>
              <p className="text-xs text-ink-soft">Đã chuyển / lỗi</p>
              <p className="tnum font-bold text-ink">
                {batch.paidCount} / {batch.failedCount}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-soft">Trạng thái</p>
              <p className="font-bold text-ink">{batch.status === 'COMPLETED' ? 'Hoàn tất' : 'Đang chi'}</p>
            </div>
          </div>

          {waiting.length > 0 && (
            <ol className="list-decimal space-y-1 rounded-md bg-paper-emit p-3 pl-7 text-xs text-ink-soft">
              <li>Tải file danh sách chuyển khoản, chuyển khoản hàng loạt trên ứng dụng ngân hàng của sàn.</li>
              <li>Lệnh nào bị ngân hàng trả về lỗi: bấm “Lỗi” ở dòng đó để trả lại ví shop.</li>
              <li>Nhập mã giao dịch chung (nếu có) rồi bấm “Hoàn tất đợt chi” cho các lệnh còn lại.</li>
            </ol>
          )}

          <ul className="divide-y divide-line rounded-md border border-line">
            {batch.items.map((w) => (
              <li key={w.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    #{w.id} · {w.seller.shopName ?? w.seller.name}{' '}
                    <span className="tnum font-bold">{formatVND(w.amount)}</span>
                  </p>
                  <p className="text-xs text-ink-soft">
                    {w.bankName} · {w.bankAccount} · {w.bankHolder}
                  </p>
                  {w.bankReference && <p className="text-xs text-emerald-700">Mã GD {w.bankReference}</p>}
                  {w.failureReason && <p className="text-xs text-error">Lỗi: {w.failureReason}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`badge ${withdrawalStatusClass(w.status)}`}>{withdrawalStatusLabel(w.status)}</span>
                  {w.status === 'APPROVED' && (
                    <>
                      <button
                        type="button"
                        className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        onClick={() => setMarking({ item: w, result: 'PAID' })}
                      >
                        Đã chuyển
                      </button>
                      <button
                        type="button"
                        className="rounded-md bg-error/10 px-2 py-1 text-xs font-semibold text-error hover:bg-error/20"
                        onClick={() => setMarking({ item: w, result: 'FAILED' })}
                      >
                        Lỗi
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {waiting.length > 0 && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <Button
                type="button"
                variant="ghost"
                className="btn--sm inline-flex items-center gap-1.5"
                loading={exportMutation.isPending}
                onClick={() => exportMutation.mutate()}
              >
                <Download size={14} aria-hidden /> Tải file chuyển khoản (CSV)
              </Button>
              <label className="block flex-1">
                <span className="label-caps">Mã giao dịch chung (tùy chọn)</span>
                <input
                  className="input"
                  value={bankReference}
                  onChange={(e) => setBankReference(e.target.value)}
                  placeholder="Mã lô chuyển khoản trên ngân hàng"
                  maxLength={100}
                />
              </label>
              <Button
                type="button"
                className="btn--sm inline-flex items-center gap-1.5"
                loading={completeMutation.isPending}
                onClick={() => completeMutation.mutate()}
              >
                <Send size={14} aria-hidden /> Hoàn tất đợt chi ({waiting.length} lệnh)
              </Button>
            </div>
          )}
        </div>
      )}
      {marking && <PayoutDialog item={marking.item} result={marking.result} onClose={() => setMarking(null)} />}
    </Dialog>
  );
}

/** Danh sách đợt chi + tạo đợt chi mới từ các lệnh đã duyệt chưa vào đợt nào. */
function BatchesPanel({ onOpen }: { onOpen: (id: number) => void }) {
  const refresh = useRefreshPayouts();
  const batchesQuery = useManageWithdrawalControllerBatches(
    { page: '1', limit: '5' },
    { query: { select: (res) => res.data } },
  );
  const batches = batchesQuery.data?.data ?? [];

  const createMutation = useMutation({
    mutationFn: () => manageWithdrawalControllerCreateBatch({}),
    onSuccess: (res) => {
      toast.success(`Đã tạo đợt chi #${res.data.id} gồm ${res.data.itemCount} lệnh`);
      refresh();
      onOpen(res.data.id);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="mt-4 rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-ink">
          <Layers size={16} className="text-accent" aria-hidden /> Đợt chi
        </p>
        <Button
          type="button"
          className="btn--sm"
          loading={createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          Tạo đợt chi từ lệnh đã duyệt
        </Button>
      </div>
      <p className="mt-1 text-xs text-ink-soft">
        Gom các lệnh đã duyệt chưa vào đợt nào để chuyển khoản hàng loạt một lần, thay vì chuyển từng lệnh.
      </p>
      {batches.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {batches.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                onClick={() => onOpen(b.id)}
                className="flex w-full items-center justify-between gap-3 py-2 text-left hover:bg-paper-emit"
              >
                <span className="text-sm text-ink">
                  <b>Đợt #{b.id}</b>
                  <span className="ml-2 text-xs text-ink-soft">
                    {formatDateTime(b.createdAt)} · {b.itemCount} lệnh · đã chuyển {b.paidCount}, lỗi {b.failedCount}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="tnum text-sm font-bold text-ink">{formatVND(b.totalAmount)}</span>
                  <span className={`badge ${b.status === 'COMPLETED' ? 'badge--active' : 'badge--pending'}`}>
                    {b.status === 'COMPLETED' ? 'Hoàn tất' : 'Đang chi'}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AdminWithdrawalsPage() {
  const [filter, setFilter] = useState('');
  const [page, setPage] = useState(1);
  const [reviewing, setReviewing] = useState<{ item: WithdrawalItem; action: 'APPROVED' | 'REJECTED' } | null>(null);
  const [marking, setMarking] = useState<{ item: WithdrawalItem; result: 'PAID' | 'FAILED' } | null>(null);
  const [openBatch, setOpenBatch] = useState<number | null>(null);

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
          Duyệt lệnh rút (trừ ví shop) → gom vào đợt chi và chuyển khoản → đánh dấu đã chuyển, hoặc chuyển lỗi để trả lại ví.
        </p>
      </div>

      <BatchesPanel onOpen={setOpenBatch} />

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
                      {w.payoutBatchId != null && (
                        <button
                          type="button"
                          className="text-xs font-semibold text-accent hover:underline"
                          onClick={() => setOpenBatch(w.payoutBatchId!)}
                        >
                          Đợt chi #{w.payoutBatchId}
                        </button>
                      )}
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
      {openBatch != null && <BatchDialog batchId={openBatch} onClose={() => setOpenBatch(null)} />}
    </div>
  );
}
