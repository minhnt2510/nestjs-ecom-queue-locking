import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { toast } from 'sonner';
import { Check, ChevronRight, Landmark, MapPin, PackagePlus, PartyPopper, Store, X } from 'lucide-react';
import {
  profileControllerUpdateProfile,
  useFinanceControllerPayoutAccount,
  useManageProductControllerFindAll,
  useShopSettingsControllerGetMySettings,
} from '../../../api/hooks';
import { errorMessage, useAuth } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';

interface Step {
  key: string;
  title: string;
  desc: string;
  done: boolean;
  icon: ReactNode;
  to?: string;
  cta?: string;
}

/**
 * Hướng dẫn khởi tạo gian hàng cho người bán mới (vd. vừa nâng cấp từ tài khoản người mua):
 * đặt tên shop, giới thiệu & địa chỉ lấy hàng, đăng sản phẩm đầu tiên, liên kết tài khoản nhận tiền.
 * Trạng thái từng bước lấy từ dữ liệu thật; xong hết hoặc người bán tự ẩn thì không hiện nữa.
 */
export function SellerOnboardingChecklist() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const welcome = params.get('welcome') === '1';
  const isOwner = user?.role?.name === 'SELLER' && !(user as { parentSellerId?: number | null } | null)?.parentSellerId;
  const storageKey = `seller-onboarding-hidden:${user?.id ?? 0}`;
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });
  const [shopName, setShopName] = useState('');

  const settingsQuery = useShopSettingsControllerGetMySettings({ query: { select: (res) => res.data, enabled: isOwner, retry: false } });
  const productsQuery = useManageProductControllerFindAll({ query: { select: (res) => res.data, enabled: isOwner } });
  const payoutQuery = useFinanceControllerPayoutAccount({ query: { select: (res) => res.data.account, enabled: isOwner, retry: false } });

  const saveName = useMutation({
    mutationFn: (name: string) => profileControllerUpdateProfile({ shopName: name }),
    onSuccess: () => {
      toast.success('Đã lưu tên gian hàng');
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const loading = settingsQuery.isPending || productsQuery.isPending || payoutQuery.isPending;
  if (!isOwner || loading) return null;

  const settings = settingsQuery.data;
  const steps: Step[] = [
    {
      key: 'name',
      title: 'Đặt tên gian hàng',
      desc: 'Tên hiển thị trên trang shop, đơn hàng và bảng tin.',
      done: !!user?.shopName?.trim(),
      icon: <Store size={16} aria-hidden />,
    },
    {
      key: 'settings',
      title: 'Giới thiệu shop & địa chỉ lấy hàng',
      desc: 'Địa chỉ lấy hàng dùng để tính phí vận chuyển và tạo vận đơn.',
      done: !!(settings?.description?.trim() && settings?.pickupAddress?.trim() && settings?.pickupProvinceCode),
      icon: <MapPin size={16} aria-hidden />,
      to: '/seller/settings',
      cta: 'Mở cài đặt shop',
    },
    {
      key: 'product',
      title: 'Đăng sản phẩm đầu tiên',
      desc: 'Sản phẩm được sàn duyệt rồi mới hiện cho người mua.',
      done: (productsQuery.data?.length ?? 0) > 0,
      icon: <PackagePlus size={16} aria-hidden />,
      to: '/seller/products/new',
      cta: 'Thêm sản phẩm',
    },
    {
      key: 'payout',
      title: 'Liên kết tài khoản ngân hàng',
      desc: 'Doanh thu vào ví khi đơn giao thành công, rút về tài khoản này.',
      done: !!payoutQuery.data,
      icon: <Landmark size={16} aria-hidden />,
      to: '/seller/finance',
      cta: 'Thêm tài khoản',
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const allDone = doneCount === steps.length;
  if (!welcome && (hidden || allDone)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      /* trình duyệt chặn lưu trữ: chỉ ẩn trong phiên này */
    }
    setHidden(true);
    if (welcome) {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete('welcome');
          return next;
        },
        { replace: true },
      );
    }
  };

  const submitName = (e: FormEvent) => {
    e.preventDefault();
    const name = shopName.trim();
    if (name.length < 2 || name.length > 100) {
      toast.error('Tên gian hàng cần từ 2 đến 100 ký tự');
      return;
    }
    saveName.mutate(name);
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-accent/20 bg-white shadow-xs" aria-label="Khởi tạo gian hàng">
      <div className="flex items-start justify-between gap-4 bg-gradient-to-r from-accent/10 via-gold-soft/60 to-transparent px-5 py-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-white">
            <PartyPopper size={20} aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-bold text-ink">
              {allDone ? 'Gian hàng đã sẵn sàng nhận đơn!' : welcome ? 'Chúc mừng bạn đã mở gian hàng trên Vendaria!' : 'Hoàn tất khởi tạo gian hàng'}
            </h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              {allDone
                ? 'Bạn đã hoàn thành các bước cơ bản. Theo dõi đơn hàng và tin nhắn ngay trên trang tổng quan.'
                : `Còn ${steps.length - doneCount} bước để gian hàng sẵn sàng bán — mỗi bước chỉ mất vài phút.`}
            </p>
          </div>
        </div>
        <button type="button" onClick={dismiss} className="rounded-lg p-1.5 text-ink-soft transition-colors hover:bg-white hover:text-ink" aria-label="Ẩn hướng dẫn khởi tạo">
          <X size={16} aria-hidden />
        </button>
      </div>

      <div className="px-5 pb-5 pt-4">
        <div className="flex items-center gap-3">
          <div
            className="h-2 flex-1 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-label="Tiến độ khởi tạo gian hàng"
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={doneCount}
          >
            <div className="h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
          </div>
          <span className="tnum text-xs font-bold text-ink">
            {doneCount}/{steps.length}
          </span>
        </div>

        <ol className="mt-4 grid gap-3 md:grid-cols-2">
          {steps.map((s, i) => (
            <li
              key={s.key}
              className={clsx('flex gap-3 rounded-xl border p-3.5', s.done ? 'border-success/30 bg-success/5' : 'border-line bg-paper-emit/30')}
            >
              <span
                className={clsx(
                  'grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold',
                  s.done ? 'bg-success text-white' : 'bg-white text-accent ring-1 ring-accent/30',
                )}
              >
                {s.done ? <Check size={16} aria-hidden /> : s.icon}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-ink">
                  <span className="text-ink-soft">Bước {i + 1}.</span> {s.title}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{s.desc}</p>
                {s.done ? (
                  <p className="mt-2 text-xs font-semibold text-success">Đã xong</p>
                ) : s.key === 'name' ? (
                  <form onSubmit={submitName} className="mt-2 flex gap-2">
                    <input
                      className="input h-9 flex-1 text-sm"
                      placeholder="VD: Xưởng Gốm Lam Hồng"
                      value={shopName}
                      maxLength={100}
                      onChange={(e) => setShopName(e.target.value)}
                      aria-label="Tên gian hàng"
                    />
                    <Button type="submit" className="btn--sm" loading={saveName.isPending}>
                      Lưu
                    </Button>
                  </form>
                ) : s.to ? (
                  <Link to={s.to} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-accent hover:underline">
                    {s.cta} <ChevronRight size={13} aria-hidden />
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
