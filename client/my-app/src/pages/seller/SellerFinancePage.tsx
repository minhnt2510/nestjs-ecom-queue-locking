import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Banknote,
  CircleDollarSign,
  Clock3,
  HandCoins,
  Wallet,
} from 'lucide-react';
import {
  financeControllerCreateWithdrawal,
  useFinanceControllerSummary,
  useFinanceControllerTransactions,
  useFinanceControllerWithdrawals,
  useSellerOrderControllerFindAllManage,
} from '../../api/hooks';
import { errorMessage } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import {
  formatDateTime,
  formatVND,
  walletTransactionTypeLabel,
  withdrawalStatusClass,
  withdrawalStatusLabel,
} from '../../lib/format';

export function SellerFinancePage() {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankAccount, setBankAccount] = useState('');
  const [bankHolder, setBankHolder] = useState('');

  const summaryQuery = useFinanceControllerSummary({
    query: { select: (res) => res.data },
  });
  const ordersQuery = useSellerOrderControllerFindAllManage({
    query: { select: (res) => res.data },
  });
  const withdrawalsQuery = useFinanceControllerWithdrawals(
    { page: '1', limit: '10' },
    { query: { select: (res) => res.data } },
  );
  const txsQuery = useFinanceControllerTransactions(
    { page: '1', limit: '10' },
    { query: { select: (res) => res.data } },
  );

  const balance = summaryQuery.data?.balance ?? 0;
  // Tiền đang chờ duyệt rút đã được giữ lại, không thể yêu cầu rút thêm.
  const pendingWithdrawal = summaryQuery.data?.pendingWithdrawal ?? 0;
  const available = summaryQuery.data?.available ?? balance;
  const totalRevenue = summaryQuery.data?.totalRevenue ?? 0;
  // Hệ thống tạm giữ doanh thu đơn còn trong thời hạn đổi trả; hết hạn tự mở khoá.
  const held = summaryQuery.data?.held ?? 0;
  const heldOrders = summaryQuery.data?.heldOrders ?? 0;
  const nextReleaseAt = summaryQuery.data?.nextReleaseAt ?? null;
  const totalWithdrawn = summaryQuery.data?.totalWithdrawn ?? 0;
  const pendingRevenue =
    ordersQuery.data
      ?.filter((o) =>
        ['PENDING_CONFIRMATION', 'PENDING_PICKUP', 'PENDING_DELIVERY'].includes(
          o.status,
        ),
      )
      .reduce(
        (sum, o) =>
          sum +
          o.snapshots.reduce((s, snap) => s + snap.price * snap.quantity, 0),
        0,
      ) ?? 0;

  const withdrawals = withdrawalsQuery.data?.data ?? [];
  const transactions = txsQuery.data?.data ?? [];

  const withdrawMutation = useMutation({
    mutationFn: () =>
      financeControllerCreateWithdrawal({
        amount: Number(amount),
        bankName: bankName.trim(),
        bankAccount: bankAccount.trim(),
        bankHolder: bankHolder.trim(),
      }),
    onSuccess: () => {
      toast.success('Đã gửi lệnh rút tiền, chờ admin duyệt');
      setAmount('');
      queryClient.invalidateQueries({ queryKey: ['/finance/summary'] });
      queryClient.invalidateQueries({ queryKey: ['/finance/withdrawals'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    withdrawMutation.mutate();
  };

  const stats = [
    {
      label: 'Có thể yêu cầu rút',
      value: formatVND(available),
      icon: Wallet,
      tone: 'bg-accent-soft text-accent',
    },
    {
      label: 'Doanh thu đã ghi nhận',
      value: formatVND(totalRevenue),
      icon: CircleDollarSign,
      tone: 'bg-emerald-100 text-emerald-700',
    },
    {
      label: 'Đã rút',
      value: formatVND(totalWithdrawn),
      icon: HandCoins,
      tone: 'bg-sky-100 text-sky-700',
    },
    {
      label: 'Tạm giữ (thời hạn đổi trả)',
      value: formatVND(held),
      icon: Clock3,
      tone: 'bg-amber-100 text-amber-700',
    },
    {
      label: 'Đang chờ giao',
      value: formatVND(pendingRevenue),
      icon: Clock3,
      tone: 'bg-gold/10 text-gold',
    },
  ];

  return (
    <div>
      <div>
        <h1 className="page-title">Tài chính</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Doanh thu đơn đã giao vào số dư (sau phí nền tảng 5%) và rút về tài
          khoản ngân hàng.
        </p>
      </div>

      {/* summary cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
            <span
              className={`grid h-9 w-9 place-items-center rounded-full ${tone}`}
            >
              <Icon size={17} aria-hidden />
            </span>
            <p className="tnum mt-3 text-2xl font-extrabold text-ink">{value}</p>
            <p className="mt-0.5 text-xs text-ink-soft">{label}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* rút tiền + lệnh rút */}
        <div className="flex flex-col gap-4">
          <form onSubmit={submit} className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <p className="flex items-center gap-2 text-sm font-bold text-ink">
              <Banknote size={16} className="text-accent" aria-hidden />
              Rút tiền về tài khoản ngân hàng
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="label-caps">Số tiền rút</span>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  max={available}
                  className="input"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
                <span className="mt-1 block text-xs text-ink-soft">
                  Có thể rút: <b className="tnum">{formatVND(available)}</b>
                  {held > 0 && (
                    <>
                      {' '}· Đang tạm giữ <b className="tnum">{formatVND(held)}</b> của {heldOrders} đơn còn trong thời hạn đổi trả
                      {nextReleaseAt ? `, đợt gần nhất mở khoá lúc ${new Date(nextReleaseAt).toLocaleString('vi-VN')}` : ''}
                    </>
                  )}
                  {pendingWithdrawal > 0 && (
                    <>
                      {' '}· Số dư ví {formatVND(balance)}, đang chờ duyệt rút{' '}
                      <b className="tnum">{formatVND(pendingWithdrawal)}</b>
                    </>
                  )}
                </span>
              </label>
              <label className="block">
                <span className="label-caps">Ngân hàng</span>
                <input
                  className="input"
                  placeholder="VD: Vietcombank"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  required
                />
              </label>
              <label className="block">
                <span className="label-caps">Số tài khoản</span>
                <input
                  className="input"
                  placeholder="VD: 0123456789"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  required
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="label-caps">Chủ tài khoản</span>
                <input
                  className="input"
                  placeholder="Tên người nhận"
                  value={bankHolder}
                  onChange={(e) => setBankHolder(e.target.value)}
                  required
                />
              </label>
            </div>
            <Button
              type="submit"
              className="mt-4 w-full"
              loading={withdrawMutation.isPending}
              disabled={available <= 0 || Number(amount) > available}
            >
              Gửi lệnh rút tiền
            </Button>
          </form>

          <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
            <p className="text-sm font-bold text-ink">Lệnh rút tiền</p>
            {withdrawalsQuery.isPending ? (
              <p className="p-6 text-sm text-ink-soft">Đang tải…</p>
            ) : withdrawals.length === 0 ? (
              <p className="p-6 text-center text-sm text-ink-soft">
                Chưa có lệnh rút nào.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {withdrawals.map((w) => (
                  <li key={w.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="tnum text-sm font-semibold text-ink">
                        {formatVND(w.amount)}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-ink-soft">
                        {w.bankName} · {w.bankHolder} ·{' '}
                        {formatDateTime(w.createdAt)}
                      </p>
                      {w.note && (
                        <p className="mt-0.5 text-xs text-ink-soft">{w.note}</p>
                      )}
                    </div>
                    <span className={`badge ${withdrawalStatusClass(w.status)}`}>
                      {withdrawalStatusLabel(w.status)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* lịch sử giao dịch */}
        <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
          <p className="text-sm font-bold text-ink">Lịch sử giao dịch</p>
          {txsQuery.isPending ? (
            <p className="p-6 text-sm text-ink-soft">Đang tải…</p>
          ) : transactions.length === 0 ? (
            <p className="p-6 text-center text-sm text-ink-soft">
              Chưa có giao dịch nào.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-line">
              {transactions.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {walletTransactionTypeLabel(t.type)}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-ink-soft">
                      {t.note ?? formatDateTime(t.createdAt)}
                    </p>
                    <p className="tnum mt-0.5 text-xs text-ink-soft">
                      Số dư sau: {formatVND(t.balanceAfter)}
                    </p>
                  </div>
                  <span
                    className={`tnum text-sm font-bold ${t.amount >= 0 ? 'text-emerald-700' : 'text-ink'}`}
                  >
                    {t.amount >= 0 ? '+' : ''}
                    {formatVND(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
