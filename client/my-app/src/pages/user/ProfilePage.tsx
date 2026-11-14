import { useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import {
  Camera,
  User,
  Package,
  Lock,
  Shield,
  ChevronRight,
  Store,
} from "lucide-react";
import { useAuth, errorMessage } from "../../auth/AuthContext";
import {
  authControllerActivate2fa,
  authControllerChangePassword,
  authControllerDisable2fa,
  authControllerEnable2fa,
} from "../../api/hooks";
import { tokenStore } from "../../api/token";
import { imageUrl } from "../../lib/format";
import { PasswordSection } from "./components/PasswordSection";
import { TwoFactorSection } from "./components/TwoFactorSection";

import axios from "axios";

/* extended profile update body (beyond orval-generated type) */
type UpdateProfileBody = {
  name?: string;
  phoneNumber?: string;
  avatar?: string;
  gender?: string;
  dateOfBirth?: Date | string;
  shopName?: string;
};

/** Dữ liệu cũ có thể lưu giới tính chữ thường ("female"); đưa về giá trị form chấp nhận. */
function normalizeGender(value: string | null | undefined): "MALE" | "FEMALE" | "OTHER" | "" {
  const v = (value ?? "").toUpperCase();
  return v === "MALE" || v === "FEMALE" || v === "OTHER" ? v : "";
}

const updateProfileApi = (body: UpdateProfileBody) =>
  axios.put("/profile", body);

/* ─── schema ─────────────────────────────────────────────── */
const profileSchema = z.object({
  name: z.string().min(1, "Vui lòng nhập tên"),
  phoneNumber: z
    .string()
    .refine(
      (v) =>
        v.trim() === "" || (v.trim().length >= 10 && v.trim().length <= 15),
      { message: "Số điện thoại từ 10 đến 15 số" },
    ),
  gender: z.enum(["MALE", "FEMALE", "OTHER", ""]).optional(),
  dateOfBirth: z.string().optional(),
  shopName: z.string().optional(),
});

type ProfileForm = z.infer<typeof profileSchema>;

/* ─── sidebar nav ─────────────────────────────────────────── */
const sidebarNav = [
  { label: "Hồ sơ", icon: User, href: "/profile", active: true },
  { label: 'Sổ địa chỉ', icon: Package, href: '/addresses', active: false },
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
      toast.success("Cập nhật hồ sơ thành công!");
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
      toast.success('Chúc mừng! Bạn đã nâng cấp tài khoản thành Người Bán thành công.');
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
    control,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? "",
      phoneNumber: user?.phoneNumber ?? "",
      gender: normalizeGender(user?.gender),
      dateOfBirth: user?.dateOfBirth
        ? new Date(user.dateOfBirth).toISOString().split("T")[0]
        : "",
      shopName: ((user as any)?.shopName as string) ?? "",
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
      toast.success("Đã cập nhật ảnh đại diện");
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
      payload.phoneNumber = values.phoneNumber.trim();
    if (values.gender) payload.gender = values.gender;
    if (values.dateOfBirth) payload.dateOfBirth = new Date(values.dateOfBirth);
    if (values.shopName?.trim()) payload.shopName = values.shopName.trim();

    await updateMutation.mutateAsync(payload);
  };

  /* avatar source: preview → user.avatar → initials */
  const avatarSrc = imageUrl(avatarPreview ?? user?.avatar ?? null);
  const initials = (user?.name ?? "U").charAt(0).toUpperCase();

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8">
      {/* page heading */}
      <h1 className="sr-only">Tài khoản</h1>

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
                Sửa hồ sơ
              </button>
            </div>
          </div>

          {/* nav items */}
          <nav className="flex flex-col" aria-label="Tài khoản">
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
              Đơn Mua
            </Link>
          </div>
        </aside>

        {/* ──── main panel ───────────────────────────────── */}
        <div className="min-w-0 flex-1">
          <div className="rounded-sm bg-white shadow-[var(--shadow-card)]">
            {/* panel header */}
            <div className="border-b border-line px-8 py-5">
              <h2 className="text-lg font-semibold text-ink">Hồ Sơ Của Tôi</h2>
              <p className="mt-0.5 text-sm text-ink-soft">
                Quản lý thông tin hồ sơ để bảo mật tài khoản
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
                    Tên đăng nhập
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
                    Tên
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
                      Thay đổi
                    </button>
                  </div>
                </div>

                {/* phone */}
                <div className="mb-5 grid grid-cols-[140px_1fr] items-start gap-4">
                  <label
                    htmlFor="profile-phone"
                    className="pt-2.5 text-right text-sm text-ink-soft"
                  >
                    Số điện thoại
                  </label>
                  <div>
                    <div className="flex items-center gap-3">
                      <input
                        id="profile-phone"
                        type="tel"
                        autoComplete="tel"
                        className="input max-w-sm"
                        aria-invalid={!!errors.phoneNumber}
                        placeholder="Nhập số điện thoại"
                        {...register("phoneNumber")}
                      />
                      <button
                        type="button"
                        onClick={() => toast.info("Tính năng đang phát triển")}
                        className="shrink-0 text-xs text-accent transition-colors hover:text-accent-strong"
                      >
                        Thay đổi
                      </button>
                    </div>
                    {errors.phoneNumber && (
                      <p className="field-error mt-1">
                        {errors.phoneNumber.message}
                      </p>
                    )}
                  </div>
                </div>



                {/* gender */}
                <div className="mb-5 grid grid-cols-[140px_1fr] items-center gap-4">
                  <span className="text-right text-sm text-ink-soft">
                    Giới tính
                  </span>
                  <Controller
                    control={control}
                    name="gender"
                    render={({ field }) => (
                      <div className="flex items-center gap-5">
                        {[
                          { value: "MALE", label: "Nam" },
                          { value: "FEMALE", label: "Nữ" },
                          { value: "OTHER", label: "Khác" },
                        ].map((opt) => (
                          <label
                            key={opt.value}
                            className="flex cursor-pointer items-center gap-1.5 text-sm text-ink"
                          >
                            <input
                              type="radio"
                              value={opt.value}
                              checked={field.value === opt.value}
                              onChange={() => field.onChange(opt.value)}
                              className="h-4 w-4 accent-accent"
                            />
                            {opt.label}
                          </label>
                        ))}
                      </div>
                    )}
                  />
                </div>

                {/* date of birth */}
                <div className="mb-8 grid grid-cols-[140px_1fr] items-start gap-4">
                  <label
                    htmlFor="profile-dob"
                    className="pt-2.5 text-right text-sm text-ink-soft"
                  >
                    Ngày sinh
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      id="profile-dob"
                      type="date"
                      className="input max-w-[200px]"
                      {...register("dateOfBirth")}
                    />
                    <button
                      type="button"
                      className="shrink-0 text-xs text-accent transition-colors hover:text-accent-strong"
                    >
                      Thay đổi
                    </button>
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
                    <span className="btn-label">Lưu</span>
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
                  Chọn ảnh
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarChange}
                />

                <div className="space-y-1 text-center text-xs text-ink-soft">
                  <p>Dụng lượng file tối đa 1 MB</p>
                  <p>Định dạng: .JPEG, .PNG</p>
                </div>
              </div>
            </div>
          </div>

          {/* đổi mật khẩu */}
          <PasswordSection />

          {/* 2FA */}
          <TwoFactorSection
            twoFactorEnabled={Boolean(user?.twoFactorEnabled)}
          />

          {/* kênh người bán */}
          {user?.roleId === 2 ? (
            <div className="mt-4 rounded-xl border border-accent/20 bg-white p-5 shadow-[var(--shadow-card)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-white shadow-xs shrink-0">
                  <Store size={22} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">
                    Kênh Người Bán {user.shopName ? `(${user.shopName})` : ''}
                  </h3>
                  <p className="text-xs text-ink-soft">Quản lý sản phẩm, đơn hàng và phân tích doanh thu</p>
                </div>
              </div>
              <Link
                to="/seller"
                className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-strong transition-colors text-center shrink-0"
              >
                Vào Kênh Bán
              </Link>
            </div>
          ) : user?.roleId !== 1 ? (
            <div className="mt-4 rounded-xl border border-accent/30 bg-gradient-to-r from-accent/10 via-accent/5 to-transparent p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-accent text-white shadow-xs shrink-0">
                  <Store size={22} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-ink">Bán Hàng Cùng Sàn</h3>
                  <p className="text-xs text-ink-soft mt-0.5 max-w-md">
                    Nâng cấp tài khoản thành Người Bán để bắt đầu mở gian hàng, đăng sản phẩm và kinh doanh ngay hôm nay.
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
                <span>{isUpgrading ? 'Đang kích hoạt...' : 'Trở thành Người Bán'}</span>
              </button>
            </div>
          ) : null}

          {/* mobile sidebar nav */}
          <div className="mt-4 rounded-sm bg-white shadow-[var(--shadow-card)] lg:hidden">
            <nav className="divide-y divide-line" aria-label="Tài khoản">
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



