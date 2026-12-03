import { useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { Camera, User, Package, ChevronRight, Store } from "lucide-react";
import { useAuth, errorMessage } from "@/features/auth/context/AuthContext";
import { tokenStore } from "@/api/token";
import { imageUrl } from "@/utils/format";
import { PasswordSection } from "@/features/account/components/PasswordSection";

import axios from "axios";
import { tr } from '@/lib/i18n';

/* extended profile update body (beyond orval-generated type) */
type UpdateProfileBody = {
  name?: string;
  phone?: string;
  avatar?: string;
  shopName?: string;
};

const updateProfileApi = (body: UpdateProfileBody) =>
  axios.put("/profile", body);

/* ─── schema ─────────────────────────────────────────────── */
const profileSchema = z.object({
  name: z.string().min(1, tr('account.vui_long_nhap_ten')),
  phoneNumber: z
    .string()
    .refine(
      (v) =>
        v.trim() === "" || (v.trim().length >= 10 && v.trim().length <= 15),
      { message: tr('account.so_dien_thoai_tu_10_den') },
    ),
  shopName: z.string().optional(),
});

type ProfileForm = z.infer<typeof profileSchema>;

/* ─── sidebar nav ─────────────────────────────────────────── */
const sidebarNav = [
  { label: tr('account.ho_so'), icon: User, href: "/profile", active: true },
  { label: tr('account.so_dia_chi'), icon: Package, href: '/addresses', active: false },
  /* 
  { label: 'Ngân hàng', icon: href: '#', active: false },
  { label: 'Đổi mật khẩu', icon: Lock, href: '#', active: false },
  { label: 'Cài đặt thông báo', icon: href: '#', active: false },
  { label: 'Những thiết lập riêng tư', icon: Shield, href: '#', active: false },
  */
];

/* ─── component ──────────────────────────────────────────── */
export function ProfilePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  /* update profile mutation */
  const updateMutation = useMutation({
    mutationFn: (body: UpdateProfileBody) => updateProfileApi(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success(tr('account.cap_nhat_ho_so_thanh_cong'));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const [isUpgrading, setIsUpgrading] = useState(false);

  const handleUpgradeToSeller = async () => {
    try {
      setIsUpgrading(true);
      const res = await axios.post('/auth/upgrade-seller');
      if (res.data?.accessToken) {
        tokenStore.setTokens(res.data.accessToken, res.data.refreshToken);
      }
      toast.success(tr('account.chuc_mung_ban_da_nang_cap'));
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      setTimeout(() => {
        window.location.href = '/seller?welcome=1';
      }, 800);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setIsUpgrading(false);
    }
  };

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? "",
      phoneNumber: user?.phone ?? "",
      shopName: user?.shopName ?? "",
    },
  });

  /* avatar upload */
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Chỉ chấp nhận file ảnh");
      return;
    }
    if (file.size > 1 * 1024 * 1024) {
      toast.error("Dụng lượng file tối đa 1 MB");
      return;
    }

    /* local preview immediately */
    setAvatarPreview(URL.createObjectURL(file));
    setIsUploadingAvatar(true);

    try {
      const form = new FormData();
      form.append("file", file);
      const res = await axios.post<{ url: string }>("/media/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const avatarUrl = res.data.url;

      await updateProfileApi({ avatar: avatarUrl });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      toast.success(tr('account.da_cap_nhat_anh_dai_dien'));
    } catch (err) {
      toast.error(errorMessage(err));
      setAvatarPreview(null);
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const onSubmit = async (values: any) => {
    const payload: UpdateProfileBody = {
      name: values.name,
    };
    if (values.phoneNumber.trim())
      payload.phone = values.phoneNumber.trim();
    if (values.shopName?.trim()) payload.shopName = values.shopName.trim();

    await updateMutation.mutateAsync(payload);
  };

  /* avatar source: preview → user.avatar → initials */
  const avatarSrc = imageUrl(avatarPreview ?? user?.avatar ?? null);
  const initials = (user?.name ?? "U").charAt(0).toUpperCase();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      {/* page heading */}
      <h1 className="sr-only">{tr('account.tai_khoan')}</h1>

      <div className="flex gap-6 items-start">
        {/* ──── sidebar ──────────────────────────────────── */}
        <aside className="hidden w-52 shrink-0 lg:block">
          {/* user mini card */}
          <div className="mb-1 flex items-center gap-3 px-1 py-3">
            <div className="relative h-10 w-10 shrink-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={user?.name}
                  className="h-10 w-10 rounded-full object-cover ring-2 ring-accent/20"
                />
              ) : (
                <span className="grid h-10 w-10 place-items-center rounded-full bg-accent-soft text-sm font-bold text-accent">
                  {initials}
                </span>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">
                {user?.name}
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 text-xs text-ink-soft transition-colors hover:text-accent"
              >
                <Camera size={11} />
                {tr('account.sua_ho_so')}
              </button>
            </div>
          </div>

          {/* nav items */}
          <nav className="flex flex-col" aria-label={tr('account.tai_khoan')}>
            {sidebarNav.map((item) => (
              <NavLink
                key={item.label}
                to={item.href}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm transition-colors ${
                    isActive
                      ? "font-semibold text-accent"
                      : "text-ink hover:text-accent"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon
                      size={16}
                      className={isActive ? "text-accent" : "text-ink-soft"}
                    />
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* order shortcut */}
          <div className="mt-4 border-t border-line pt-4">
            <Link
              to="/orders"
              className="flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm text-ink transition-colors hover:text-accent"
            >
              <Package size={16} className="text-ink-soft" />
              {tr('account.don_mua')}
            </Link>
          </div>
        </aside>

        {/* ──── main panel ───────────────────────────────── */}
        <div className="min-w-0 flex-1">
          <div className="rounded-sm bg-white shadow-[var(--shadow-card)]">
            {/* panel header */}
            <div className="border-b border-line px-8 py-5">
              <h2 className="text-lg font-semibold text-ink">{tr('account.ho_so_cua_toi')}</h2>
              <p className="mt-0.5 text-sm text-ink-soft">
                {tr('account.quan_ly_thong_tin_ho_so')}
              </p>
            </div>

            {/* panel body */}
            <div className="flex flex-col-reverse gap-8 px-8 py-8 md:flex-row">
              {/* form */}
              <form
                className="min-w-0 flex-1"
                onSubmit={handleSubmit(onSubmit, () =>
                  toast.error("Thông tin chưa hợp lệ, kiểm tra lại các ô được đánh dấu."),
                )}
                noValidate
              >
                {/* username (readonly) */}
                <div className="mb-5 grid grid-cols-[140px_1fr] items-center gap-4">
                  <label className="text-right text-sm text-ink-soft">
                    {tr('account.ten_dang_nhap')}
                  </label>
                  <span className="text-sm text-ink">
                    {user?.email?.split("@")[0]}
                  </span>
                </div>

                {/* name */}
                <div className="mb-5 grid grid-cols-[140px_1fr] items-start gap-4">
                  <label
                    htmlFor="profile-name"
                    className="pt-2.5 text-right text-sm text-ink-soft"
                  >
                    {tr('account.ten')}
                  </label>
                  <div>
                    <input
                      id="profile-name"
                      className="input max-w-sm"
                      autoComplete="name"
                      aria-invalid={!!errors.name}
                      {...register("name")}
                    />
                    {errors.name && (
                      <p className="field-error mt-1">{errors.name.message}</p>
                    )}
                  </div>
                </div>

                {/* email (readonly) */}
                <div className="mb-5 grid grid-cols-[140px_1fr] items-center gap-4">
                  <label className="text-right text-sm text-ink-soft">
                    Email
                  </label>
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-ink">
                      {user?.email
                        ? user.email.slice(0, 2) +
                          "*".repeat(Math.max(0, user.email.indexOf("@") - 2)) +
                          user.email.slice(user.email.indexOf("@"))
                        : ""}
                    </span>
                    <button
                      type="button"
                      onClick={() => toast.info("Tính năng đang phát triển")}
                      className="text-xs text-accent transition-colors hover:text-accent-strong"
                    >
                      {tr('account.thay_doi')}
                    </button>
                  </div>
                </div>

                {/* phone */}
                <div className="mb-5 grid grid-cols-[140px_1fr] items-start gap-4">
                  <label
                    htmlFor="profile-phone"
                    className="pt-2.5 text-right text-sm text-ink-soft"
                  >
                    {tr('account.so_dien_thoai')}
                  </label>
                  <div>
                    <div className="flex items-center gap-3">
                      <input
                        id="profile-phone"
                        type="tel"
                        autoComplete="tel"
                        className="input max-w-sm"
                        aria-invalid={!!errors.phoneNumber}
                        placeholder={tr('account.nhap_so_dien_thoai')}
                        {...register("phoneNumber")}
                      />
                      <button
                        type="button"
                        onClick={() => toast.info("Tính năng đang phát triển")}
                        className="shrink-0 text-xs text-accent transition-colors hover:text-accent-strong"
                      >
                        {tr('account.thay_doi')}
                      </button>
                    </div>
                    {errors.phoneNumber && (
                      <p className="field-error mt-1">
                        {errors.phoneNumber.message}
                      </p>
                    )}
                  </div>
                </div>



                {/* save button */}
                <div className="grid grid-cols-[140px_1fr] gap-4">
                  <div />
                  <button
                    type="submit"
                    disabled={isSubmitting || updateMutation.isPending}
                    data-loading={isSubmitting || updateMutation.isPending}
                    className="btn btn--primary w-36"
                  >
                    <span className="btn-label">{tr('account.luu')}</span>
                  </button>
                </div>
              </form>

              {/* avatar column */}
              <div className="flex shrink-0 flex-col items-center gap-4 md:w-52 md:border-l md:border-line md:pl-8">
                {/* avatar display */}
                <div className="relative">
                  <div className="h-28 w-28 overflow-hidden rounded-full ring-4 ring-line">
                    {avatarSrc ? (
                      <img
                        src={avatarSrc}
                        alt={user?.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="grid h-full w-full place-items-center bg-accent-soft text-4xl font-bold text-accent">
                        {initials}
                      </span>
                    )}
                  </div>
                  {isUploadingAvatar && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/40">
                      <div className="h-6 w-6 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    </div>
                  )}
                </div>

                {/* upload button */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  className="btn btn--ghost flex items-center gap-2 px-4 text-sm"
                >
                  <Camera size={14} />
                  {tr('account.chon_anh')}
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarChange}
                />

                <div className="space-y-1 text-center text-xs text-ink-soft">
                  <p>{tr('account.dung_luong_file_toi_da_1')}</p>
                  <p>{tr('account.dinh_dang_jpeg_png')}</p>
                </div>
              </div>
            </div>
          </div>

          {/* đổi mật khẩu */}
          <PasswordSection />

          {/* kênh người bán */}
          {user?.role === 'SELLER' ? (
            <div className="mt-4 rounded-xl border border-accent/20 bg-white p-5 shadow-[var(--shadow-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-white shadow-xs shrink-0">
                  <Store size={22} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">
                    {tr('account.kenh_nguoi_ban')} {user.shopName ? `(${user.shopName})` : ''}
                  </h3>
                  <p className="text-xs text-ink-soft">{tr('account.quan_ly_san_pham_don_hang')}</p>
                </div>
              </div>
              <Link
                to="/seller"
                className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-strong transition-colors text-center shrink-0"
              >
                {tr('account.vao_kenh_ban')}
              </Link>
            </div>
          ) : user?.role !== 'ADMIN' ? (
            <div className="mt-4 rounded-lg border border-line bg-paper-emit p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-white shadow-xs shrink-0">
                  <Store size={22} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">{tr('account.ban_hang_cung_san')}</h3>
                  <p className="text-xs text-ink-soft mt-0.5 max-w-md">
                    {tr('account.nang_cap_tai_khoan_thanh_nguoi')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isUpgrading}
                onClick={handleUpgradeToSeller}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-accent-strong transition-colors cursor-pointer disabled:opacity-60 shrink-0"
              >
                <Store size={14} />
                <span>{isUpgrading ? tr('account.dang_kich_hoat') : tr('account.tro_thanh_nguoi_ban')}</span>
              </button>
            </div>
          ) : null}

          {/* mobile sidebar nav */}
          <div className="mt-4 rounded-sm bg-white shadow-[var(--shadow-card)] lg:hidden">
            <nav className="divide-y divide-line" aria-label={tr('account.tai_khoan')}>
              {sidebarNav.slice(1).map((item) => (
                <Link
                  key={item.label}
                  to={item.href}
                  className="flex items-center justify-between px-5 py-3.5 text-sm text-ink"
                >
                  <div className="flex items-center gap-3">
                    <item.icon size={16} className="text-ink-soft" />
                    {item.label}
                  </div>
                  <ChevronRight size={16} className="text-ink-soft" />
                </Link>
              ))}
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}



