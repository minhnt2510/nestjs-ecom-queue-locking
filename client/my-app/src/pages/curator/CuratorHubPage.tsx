import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  Clock,
  Copy,
  ExternalLink,
  HelpCircle,
  MousePointerClick,
  Plus,
  Search,
  Share2,
  ShoppingBag,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../auth/AuthContext';
import { productControllerFindAll } from '../../api/hooks';
import {
  CURATOR_STATUS_CLASS,
  CURATOR_STATUS_LABEL,
  curatorProductHref,
  useCuratorActions,
  useMyCurator,
  type CuratorProfile,
  type ShowcaseItem,
} from '../../api/curator';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { formatVND } from '../../lib/format';

/** Trang cá nhân Curator: đăng ký, xem thống kê, quản lý tủ hàng & lấy link PR sản phẩm */
export function CuratorHubPage() {
  const { status } = useAuth();
  const authed = status === 'authenticated';
  const { data, isLoading } = useMyCurator(authed);

  if (status === 'loading' || (authed && isLoading)) {
    return <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-ink-soft">Đang tải…</div>;
  }
  if (!authed) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <Award className="mx-auto text-accent" size={36} />
        <h1 className="page-title mt-3">Curator — Tủ hàng tuyển chọn</h1>
        <p className="mt-2 text-sm text-ink-soft">Đăng nhập để đăng ký trở thành curator và lập tủ hàng của riêng bạn.</p>
        <Link to="/login" className="btn btn--primary mt-6 inline-flex">Đăng nhập</Link>
      </div>
    );
  }

  const profile = data?.profile ?? null;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      {!profile || profile.status === 'REJECTED' ? (
        <RegisterSection profile={profile} />
      ) : profile.status === 'APPROVED' ? (
        <Dashboard profile={profile} items={data!.items} stats={data!.stats!} />
      ) : (
        <StatusSection profile={profile} />
      )}
    </div>
  );
}

function StatusBadge({ profile }: { profile: CuratorProfile }) {
  return (
    <span className={clsx('rounded-full px-2.5 py-0.5 text-xs font-semibold', CURATOR_STATUS_CLASS[profile.status])}>
      {CURATOR_STATUS_LABEL[profile.status]}
    </span>
  );
}

function ProfileForm({
  profile,
  submitLabel,
  onSubmit,
  pending,
}: {
  profile: CuratorProfile | null;
  submitLabel: string;
  pending: boolean;
  onSubmit: (v: { displayName: string; socialChannel?: string; niche?: string; bio?: string }) => void;
}) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [socialChannel, setSocialChannel] = useState(profile?.socialChannel ?? '');
  const [niche, setNiche] = useState(profile?.niche ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      toast.error('Tên hiển thị tối thiểu 2 ký tự');
      return;
    }
    onSubmit({
      displayName: displayName.trim(),
      socialChannel: socialChannel.trim() || undefined,
      niche: niche.trim() || undefined,
      bio: bio.trim() || undefined,
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <Field label="Tên hiển thị *" value={displayName} maxLength={60} onChange={(e) => setDisplayName(e.target.value)} placeholder="VD: Mai Anh Stylist" />
      <Field label="Kênh mạng xã hội" value={socialChannel} maxLength={200} onChange={(e) => setSocialChannel(e.target.value)} placeholder="Link TikTok / Instagram / Facebook" />
      <Field label="Lĩnh vực" value={niche} maxLength={100} onChange={(e) => setNiche(e.target.value)} placeholder="VD: Đồ gốm, Thời trang, Thủ công mỹ nghệ" />
      <div className="field">
        <label className="field-label" htmlFor="curator-bio">Giới thiệu bản thân & tiêu chí tuyển chọn</label>
        <textarea
          id="curator-bio"
          className="input min-h-24 resize-y"
          maxLength={500}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Bạn tuyển chọn sản phẩm theo phong cách hoặc tiêu chuẩn nào?"
        />
        <span className="field-helper">{bio.length}/500</span>
      </div>
      <div className="mt-2">
        <Button type="submit" disabled={pending}>{pending ? 'Đang gửi…' : submitLabel}</Button>
      </div>
    </form>
  );
}

function RegisterSection({ profile }: { profile: CuratorProfile | null }) {
  const { register } = useCuratorActions();
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-accent">Chương trình Tiếp thị Liên kết (Curator / KOC)</p>
        <h1 className="page-title mt-1">Trở thành người tuyển chọn của sàn</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Lập tủ hàng gồm những tác phẩm bạn thật sự yêu thích và tin dùng từ các xưởng thủ công. Mỗi đơn hàng phát sinh qua link của bạn đều được tự động quy kết hoa hồng minh bạch.
        </p>
        <ul className="mt-4 flex flex-col gap-3 text-sm">
          {[
            ['Đăng ký hồ sơ', 'Giới thiệu bản thân, phong cách thẩm mỹ và kênh mạng xã hội (TikTok, Instagram, Facebook).'],
            ['Sàn phê duyệt', 'Ban quản trị duyệt hồ sơ để đảm bảo chất lượng và uy tín của các chuyên gia tuyển chọn.'],
            ['Lập tủ hàng & Lấy link PR', 'Chọn sản phẩm từ các gian hàng, viết cảm nhận chuyên môn và sao chép link giới thiệu.'],
            ['Theo dõi hiệu quả', 'Xem lượt bấm, số đơn chốt thành công, GMV và số dư hoa hồng thực tế.'],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-white">{i + 1}</span>
              <span><strong className="text-ink">{t}:</strong> <span className="text-ink-soft">{d}</span></span>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
        {profile?.status === 'REJECTED' && (
          <div className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">
            Hồ sơ trước chưa được duyệt{profile.rejectReason ? `: ${profile.rejectReason}` : ''}. Bạn có thể chỉnh sửa và gửi lại.
          </div>
        )}
        <h2 className="text-base font-bold text-ink">{profile ? 'Gửi lại hồ sơ' : 'Đăng ký Curator'}</h2>
        <div className="mt-3">
          <ProfileForm profile={profile} submitLabel="Gửi hồ sơ" pending={register.isPending} onSubmit={(v) => register.mutate(v)} />
        </div>
      </div>
    </div>
  );
}

function StatusSection({ profile }: { profile: CuratorProfile }) {
  const { update } = useCuratorActions();
  return (
    <div className="mx-auto max-w-xl">
      <div className="rounded-lg bg-white p-5 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-2">
          <Clock size={18} className="text-accent" />
          <h1 className="text-lg font-bold text-ink">Hồ sơ Curator</h1>
          <StatusBadge profile={profile} />
        </div>
        <p className="mt-2 text-sm text-ink-soft">
          {profile.status === 'PENDING'
            ? 'Hồ sơ của bạn đang được Ban Quản Trị xem xét. Bạn sẽ nhận thông báo ngay khi hồ sơ được duyệt.'
            : `Tài khoản Curator đang tạm khóa${profile.rejectReason ? `: ${profile.rejectReason}` : ''}.`}
        </p>
        {profile.status === 'PENDING' && (
          <div className="mt-4 border-t border-line pt-4">
            <ProfileForm profile={profile} submitLabel="Lưu thay đổi" pending={update.isPending} onSubmit={(v) => update.mutate(v)} />
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, hint }: { icon: typeof Award; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-soft"><Icon size={14} />{label}</div>
      <p className="tnum mt-1 text-xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-ink-soft">{hint}</p>}
    </div>
  );
}

function Dashboard({
  profile,
  items,
  stats,
}: {
  profile: CuratorProfile;
  items: ShowcaseItem[];
  stats: NonNullable<ReturnType<typeof useMyCurator>['data']>['stats'] & object;
}) {
  const publicPath = `/curators/${profile.id}`;
  const [copiedShowcase, setCopiedShowcase] = useState(false);

  const copyShowcaseLink = () => {
    const fullUrl = window.location.origin + publicPath;
    navigator.clipboard?.writeText(fullUrl);
    setCopiedShowcase(true);
    toast.success('Đã sao chép link Tủ hàng cá nhân!');
    setTimeout(() => setCopiedShowcase(false), 2000);
  };

  return (
    <div>
      {/* Header Profile */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="page-title">{profile.displayName}</h1>
            <StatusBadge profile={profile} />
          </div>
          <p className="mt-1 text-sm text-ink-soft">
            {profile.niche ? `${profile.niche} · ` : ''}Bậc {profile.tier} · Tủ hàng tối đa {profile.maxShowcase} sản phẩm
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="soft" className="btn--sm inline-flex items-center gap-1.5" onClick={copyShowcaseLink}>
            {copiedShowcase ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copiedShowcase ? 'Đã sao chép' : 'Sao chép link tủ hàng'}
          </Button>
          <Link to={publicPath} target="_blank" className="btn btn--soft btn--sm inline-flex items-center gap-1">
            <ExternalLink size={14} />Xem tủ hàng công khai
          </Link>
        </div>
      </div>

      {/* Hướng dẫn PR & Tiếp thị liên kết */}
      <div className="mt-4 rounded-lg border border-accent/20 bg-accent/5 p-4 text-xs text-ink">
        <p className="font-bold text-accent inline-flex items-center gap-1.5 text-sm">
          <Share2 size={15} /> Cách quảng bá sản phẩm & nhận hoa hồng:
        </p>
        <div className="mt-2 grid grid-cols-1 md:grid-cols-3 gap-3 text-ink-soft">
          <div className="rounded bg-white p-2.5 shadow-sm">
            <p className="font-semibold text-ink">1. Chia sẻ toàn bộ tủ hàng</p>
            <p className="mt-1">Dùng nút <strong>"Sao chép link tủ hàng"</strong> ở trên để gắn vào Bio TikTok, Instagram hoặc Facebook.</p>
          </div>
          <div className="rounded bg-white p-2.5 shadow-sm">
            <p className="font-semibold text-ink">2. PR từng sản phẩm riêng lẻ</p>
            <p className="mt-1">Bấm nút <strong>"Link PR"</strong> tại từng món đồ bên dưới để lấy link mang mã <code>?ref=curator:{profile.id}</code> gắn vào video/bài viết.</p>
          </div>
          <div className="rounded bg-white p-2.5 shadow-sm">
            <p className="font-semibold text-ink">3. Tự động quy kết hoa hồng</p>
            <p className="mt-1">Khách mở link và đặt hàng trong 7 ngày $\rightarrow$ hệ thống tự động ghi nhận hoa hồng vào tài khoản của bạn.</p>
          </div>
        </div>
      </div>

      {/* Chỉ số thống kê */}
      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
        <StatCard icon={MousePointerClick} label="Lượt bấm link" value={String(stats.clicks)} hint="Tổng số lần khách click link PR" />
        <StatCard icon={ShoppingBag} label="Đơn hàng" value={String(stats.orders)} hint="Đơn hàng phát sinh từ link của bạn" />
        <StatCard icon={TrendingUp} label="Doanh thu (GMV)" value={formatVND(stats.gmv)} hint="Tổng giá trị đơn hàng thành công" />
        <StatCard icon={Award} label="Tỉ lệ chuyển đổi" value={stats.conversionRate == null ? '—' : `${stats.conversionRate}%`} hint="Đơn hàng / lượt bấm link" />
        <StatCard icon={Wallet} label="Hoa hồng ước tính" value={formatVND(stats.estimatedCommission)} hint={`${Math.round(stats.commissionRate * 100)}% GMV hoa hồng`} />
      </div>

      <ShowcaseEditor profileId={profile.id} items={items} max={profile.maxShowcase} />
    </div>
  );
}

function ShowcaseEditor({ profileId, items, max }: { profileId: number; items: ShowcaseItem[]; max: number }) {
  const { removeItem, reorder, updateItem } = useCuratorActions();
  const [editing, setEditing] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const move = (index: number, dir: -1 | 1) => {
    const ids = items.map((i) => i.productId);
    const j = index + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[index], ids[j]] = [ids[j], ids[index]];
    reorder.mutate(ids);
  };

  const copyProductAffiliateLink = (productId: number) => {
    const link = `${window.location.origin}${curatorProductHref(profileId, productId)}`;
    navigator.clipboard?.writeText(link);
    setCopiedId(productId);
    toast.success(`Đã sao chép link tiếp thị sản phẩm (#${productId})!`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="mt-6 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
      <section className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-ink">
            Tủ hàng của tôi <span className="text-sm font-normal text-ink-soft">({items.length}/{max})</span>
          </h2>
          <span className="text-xs text-ink-soft">Kéo hoặc dùng mũi tên để sắp xếp thứ tự</span>
        </div>

        {items.length === 0 ? (
          <p className="mt-6 pb-6 text-center text-sm text-ink-soft">Chưa có sản phẩm. Tìm và thêm sản phẩm ở khung bên cạnh.</p>
        ) : (
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {items.map((it, index) => (
              <li key={it.id} className="flex gap-3 py-3">
                <img src={it.product.image ?? undefined} alt="" className="h-16 w-16 shrink-0 rounded-md border border-line bg-paper-emit object-cover" />
                <div className="min-w-0 flex-1">
                  <Link to={`/products/${it.productId}`} className="line-clamp-1 text-sm font-semibold text-ink hover:text-accent">
                    {it.product.name}
                  </Link>
                  <p className="text-xs text-ink-soft">{formatVND(it.product.price)} · {it.product.shopName ?? 'Gian hàng'}</p>
                  
                  {!it.visible && (
                    <p className="text-xs font-semibold text-amber-700">Sản phẩm đang ẩn khỏi sàn — người mua sẽ không thấy</p>
                  )}

                  {editing === it.productId ? (
                    <div className="mt-1.5 flex gap-2">
                      <input
                        className="input h-8 flex-1 text-xs"
                        value={note}
                        maxLength={300}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Nhận xét chuyên môn của bạn về sản phẩm này..."
                      />
                      <Button
                        className="btn--sm"
                        disabled={updateItem.isPending}
                        onClick={() => updateItem.mutate({ productId: it.productId, curatorNote: note.trim() || null }, { onSuccess: () => setEditing(null) })}
                      >
                        Lưu
                      </Button>
                      <Button variant="ghost" className="btn--sm" onClick={() => setEditing(null)}>Huỷ</Button>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className="text-left text-xs italic text-ink-soft hover:text-ink"
                        onClick={() => { setEditing(it.productId); setNote(it.curatorNote ?? ''); }}
                      >
                        {it.curatorNote ? `“${it.curatorNote}”` : '+ Thêm nhận xét / review'}
                      </button>

                      {/* Nút sao chép link PR cho từng sản phẩm */}
                      <button
                        type="button"
                        onClick={() => copyProductAffiliateLink(it.productId)}
                        className="inline-flex items-center gap-1 rounded bg-accent/10 px-2 py-0.5 text-[11px] font-medium text-accent hover:bg-accent/20 transition-colors ml-auto"
                      >
                        {copiedId === it.productId ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                        {copiedId === it.productId ? 'Đã sao chép link' : 'Sao chép link PR'}
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-center gap-1">
                  <button type="button" aria-label="Lên" disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)} className="rounded p-1 text-ink-soft hover:bg-paper-emit disabled:opacity-30"><ArrowUp size={14} /></button>
                  <button type="button" aria-label="Xuống" disabled={index === items.length - 1 || reorder.isPending} onClick={() => move(index, 1)} className="rounded p-1 text-ink-soft hover:bg-paper-emit disabled:opacity-30"><ArrowDown size={14} /></button>
                  <button type="button" aria-label="Xoá" disabled={removeItem.isPending} onClick={() => removeItem.mutate(it.productId)} className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 size={14} /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ProductPicker existing={new Set(items.map((i) => i.productId))} full={items.length >= max} />
    </div>
  );
}

function ProductPicker({ existing, full }: { existing: Set<number>; full: boolean }) {
  const { addItem } = useCuratorActions();
  const [input, setInput] = useState('');
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setKeyword(input.trim()), 350);
    return () => clearTimeout(t);
  }, [input]);

  const { data, isFetching } = useQuery({
    queryKey: ['curator-picker', keyword],
    queryFn: async () => (await productControllerFindAll({ page: 1, limit: 8, ...(keyword ? { keyword } : {}) })).data.data,
  });

  return (
    <section className="rounded-lg bg-white p-4 shadow-[var(--shadow-card)]">
      <h2 className="text-base font-bold text-ink">Thêm tác phẩm vào tủ</h2>
      <div className="relative mt-3">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input className="input pl-8" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tìm tác phẩm thủ công…" />
      </div>
      {full && <p className="mt-2 text-xs font-semibold text-amber-700">Tủ hàng đã đầy — xoá bớt để thêm sản phẩm mới.</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {isFetching && !data && <li className="text-sm text-ink-soft">Đang tìm…</li>}
        {data?.length === 0 && <li className="text-sm text-ink-soft">Không tìm thấy sản phẩm.</li>}
        {data?.map((p) => {
          const added = existing.has(p.id);
          const image = (p.skus?.[0]?.images as string[] | undefined)?.[0];
          return (
            <li key={p.id} className="flex items-center gap-2.5">
              <img src={image || undefined} alt="" className="h-10 w-10 shrink-0 rounded border border-line bg-paper-emit object-cover" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-1 text-xs font-semibold text-ink">{p.translations?.[0]?.name ?? `Sản phẩm #${p.id}`}</p>
                <p className="text-[11px] text-ink-soft">{formatVND(p.skus?.[0]?.price ?? p.basePrice)}</p>
              </div>
              <button
                type="button"
                disabled={added || full || addItem.isPending}
                onClick={() => addItem.mutate({ productId: p.id })}
                className={clsx('inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold', added ? 'bg-paper-emit text-ink-soft' : 'bg-accent text-white hover:bg-accent-strong disabled:opacity-40')}
              >
                {added ? 'Đã thêm' : (<><Plus size={12} />Thêm</>)}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
