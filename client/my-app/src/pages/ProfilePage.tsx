import { useRef, useState } from "react";
import { Link } from "react-router-dom";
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
} from "lucide-react";
import { useAuth, errorMessage } from "../auth/AuthContext";
import {
  authControllerActivate2fa,
  authControllerChangePassword,
  authControllerDisable2fa,
  authControllerEnable2fa,
  authControllerUpgradeSeller,
} from "../api/hooks";
import { tokenStore } from "../api/token";
import { Store } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Dialog } from "../components/ui/Dialog";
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
  /* 
  { label: 'Ngân hàng', icon: href: '#', active: false },
  { label: 'Địa chỉ', icon: Package, href: '#', active: false },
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
      queryClient.invalidateQueries({ queryKey: ["session"] });
      toast.success("Cập nhật hồ sơ thành công!");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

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
      gender:
        (user?.gender as "MALE" | "FEMALE" | "OTHER" | "" | undefined) ?? "",
      dateOfBirth: user?.dateOfBirth
        ? new Date(user.dateOfBirth).toISOString().split("T")[0]
        : "",
      shopName: (user as any)?.shopName ?? "",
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
      queryClient.invalidateQueries({ queryKey: ["session"] });
      toast.success("Đã cập nhật ảnh đại diện");
    } catch (err) {
      toast.error(errorMessage(err));
      setAvatarPreview(null);
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const onSubmit = async (values: ProfileForm) => {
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
  const avatarSrc = avatarPreview ?? user?.avatar ?? null;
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
              <Link
                key={item.label}
                to={item.href}
                className={`flex items-center gap-3 rounded-sm px-3 py-2.5 text-sm transition-colors ${
                  item.active
                    ? "font-semibold text-accent"
                    : "text-ink hover:text-accent"
                }`}
              >
                <item.icon
                  size={16}
                  className={item.active ? "text-accent" : "text-ink-soft"}
                />
                {item.label}
              </Link>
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
                onSubmit={handleSubmit(onSubmit)}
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

                {/* shopName (for seller) */}
                {user?.roleId === 3 && (
                  <div className="mb-5 grid grid-cols-[140px_1fr] items-start gap-4">
                    <label
                      htmlFor="profile-shop-name"
                      className="pt-2.5 text-right text-sm text-ink-soft"
                    >
                      Tên shop
                    </label>
                    <div>
                      <input
                        id="profile-shop-name"
                        className="input max-w-sm"
                        autoComplete="organization"
                        aria-invalid={!!errors.shopName}
                        {...register("shopName")}
                      />
                      {errors.shopName && (
                        <p className="field-error mt-1">
                          {errors.shopName.message}
                        </p>
                      )}
                    </div>
                  </div>
                )}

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

/* ─── Đăng ký kênh người bán ────────────────────────────────── */
function SellerUpgradeSection() {
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);

  const upgradeMutation = useMutation({
    mutationFn: () => authControllerUpgradeSeller(),
    onSuccess: ({ data }) => {
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      queryClient.invalidateQueries({ queryKey: ["session"] });
      toast.success(data.message ?? "Bạn đã trở thành người bán");
      setConfirming(false);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <div className="mt-4 rounded-sm bg-white p-6 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Store size={16} className="text-accent" aria-hidden />
            Kênh người bán
          </h2>
          <p className="mt-1 max-w-lg text-sm leading-relaxed text-ink-soft">
            Bán sản phẩm trên sàn: quản lý kho hàng, đơn hàng và doanh thu ngay
            trong một tài khoản. Miễn phí đăng ký.
          </p>
        </div>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setConfirming(true)}
        >
          Đăng ký bán hàng
        </button>
      </div>

      {confirming && (
        <Dialog
          open
          title="Đăng ký kênh người bán"
          onClose={() => setConfirming(false)}
        >
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            Tài khoản của bạn sẽ được nâng cấp thành{" "}
            <span className="font-semibold text-ink">Người bán</span> — bật quản
            lý sản phẩm, đơn hàng và doanh thu. Bạn vẫn mua sắm bình thường như
            người dùng.
          </p>
          <div className="mt-8 flex gap-3">
            <Button variant="ghost" wide onClick={() => setConfirming(false)}>
              Để sau
            </Button>
            <Button
              wide
              loading={upgradeMutation.isPending}
              onClick={() => upgradeMutation.mutate()}
            >
              Xác nhận
            </Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

/* ─── Đổi mật khẩu ─────────────────────────────────────────── */
function PasswordSection() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (body: { oldPassword: string; newPassword: string }) =>
      authControllerChangePassword(body),
    onSuccess: () => {
      toast.success("Đã đổi mật khẩu thành công");
      setOldPassword("");
      setNewPassword("");
      setConfirm("");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = () => {
    if (newPassword.length < 6) {
      setError("Mật khẩu mới tối thiểu 6 ký tự");
      return;
    }
    if (newPassword !== confirm) {
      setError("Xác nhận mật khẩu không khớp");
      return;
    }
    setError(null);
    mutation.mutate({ oldPassword, newPassword });
  };

  return (
    <div className="mt-4 rounded-sm bg-white p-6 shadow-[var(--shadow-card)]">
      <h2 className="flex items-center gap-2 text-base font-bold text-ink">
        <Lock size={16} className="text-accent" aria-hidden />
        Đổi mật khẩu
      </h2>
      <div className="mt-4 flex max-w-md flex-col gap-4">
        <input
          className="input"
          type="password"
          placeholder="Mật khẩu hiện tại"
          value={oldPassword}
          onChange={(e) => setOldPassword(e.target.value)}
          autoComplete="current-password"
        />
        <input
          className="input"
          type="password"
          placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
        />
        <input
          className="input"
          type="password"
          placeholder="Nhập lại mật khẩu mới"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
        />
        {error && (
          <p className="text-xs font-medium text-error" role="alert">
            {error}
          </p>
        )}
        <button
          type="button"
          className="btn btn--primary w-36"
          disabled={mutation.isPending || !oldPassword || !newPassword}
          data-loading={mutation.isPending}
          onClick={submit}
        >
          <span className="btn-label">Cập nhật</span>
        </button>
        <p className="text-xs leading-relaxed text-ink-soft">
          Sau khi đổi mật khẩu, bạn sẽ cần đăng nhập lại trên tất cả các thiết
          bị.
        </p>
      </div>
    </div>
  );
}

/* ─── Bảo mật 2 lớp (2FA) ──────────────────────────────────── */
function TwoFactorSection({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const queryClient = useQueryClient();
  const [enabling, setEnabling] = useState(false);
  const [secret, setSecret] = useState("");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refreshProfile = () =>
    queryClient.invalidateQueries({ queryKey: ["session"] });

  const enableMutation = useMutation({
    mutationFn: () => authControllerEnable2fa(),
    onSuccess: ({ data }) => {
      setSecret(data.secret);
      setOtpauthUrl(data.otpauthUrl);
      setEnabling(true);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const activateMutation = useMutation({
    mutationFn: () => authControllerActivate2fa({ secret, code }),
    onSuccess: () => {
      toast.success("Đã bật xác thực 2 lớp");
      setEnabling(false);
      setSecret("");
      setOtpauthUrl("");
      setCode("");
      refreshProfile();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const disableMutation = useMutation({
    mutationFn: () => authControllerDisable2fa({ code }),
    onSuccess: () => {
      toast.success("Đã tắt xác thực 2 lớp");
      setCode("");
      refreshProfile();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = () => {
    if (!/^\d{6}$/.test(code)) {
      setError("Mã xác thực gồm 6 chữ số");
      return;
    }
    setError(null);
    if (enabling) {
      activateMutation.mutate();
    } else if (twoFactorEnabled) {
      disableMutation.mutate();
    }
  };

  if (enabling) {
    return (
      <div className="mt-4 rounded-sm bg-white p-6 shadow-[var(--shadow-card)]">
        <h2 className="flex items-center gap-2 text-base font-bold text-ink">
          <Shield size={16} className="text-accent" aria-hidden />
          Kích hoạt xác thực 2 lớp
        </h2>
        <div className="mt-4 flex flex-col items-start gap-4 sm:flex-row">
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(otpauthUrl)}`}
            alt="Mã QR 2FA"
            className="h-40 w-40 rounded-md border border-line"
          />
          <div className="max-w-md">
            <p className="text-sm leading-relaxed text-ink-soft">
              Quét mã QR bằng ứng dụng xác thực (Google Authenticator, Authy…)
              hoặc nhập mã vào ứng dụng:
            </p>
            <p className="mt-2 break-all rounded-md bg-paper-emit px-3 py-2 font-mono text-xs text-ink">
              {secret}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">
              Sau đó nhập mã 6 chữ số từ ứng dụng để xác nhận:
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                className="input w-32 text-center tracking-[0.3em]"
                placeholder="••••••"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              <button
                type="button"
                className="btn btn--primary"
                disabled={activateMutation.isPending}
                data-loading={activateMutation.isPending}
                onClick={submit}
              >
                <span className="btn-label">Xác nhận</span>
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setEnabling(false);
                  setSecret("");
                  setOtpauthUrl("");
                }}
              >
                Hủy
              </button>
            </div>
            {error && (
              <p className="mt-2 text-xs font-medium text-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-4 rounded-sm bg-white p-6 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-ink">
            <Shield size={16} className="text-accent" aria-hidden />
            Xác thực 2 lớp (2FA)
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {twoFactorEnabled
              ? "Đã bật — mỗi lần đăng nhập cần thêm mã xác thực 6 chữ số."
              : "Tăng cường bảo mật tài khoản bằng mã xác thực khi đăng nhập."}
          </p>
        </div>
        <span
          className={
            twoFactorEnabled ? "badge badge--active" : "badge badge--pending"
          }
        >
          {twoFactorEnabled ? "Đã bật" : "Chưa bật"}
        </span>
      </div>

      {twoFactorEnabled ? (
        <div className="mt-4 flex max-w-md items-end gap-2">
          <div className="flex-1">
            <input
              className="input w-full text-center tracking-[0.3em]"
              placeholder="Nhập mã 6 chữ số hiện tại"
              inputMode="numeric"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            {error && (
              <p className="mt-1.5 text-xs font-medium text-error" role="alert">
                {error}
              </p>
            )}
          </div>
          <button
            type="button"
            className="btn btn--ghost"
            disabled={disableMutation.isPending}
            data-loading={disableMutation.isPending}
            onClick={submit}
          >
            <span className="btn-label">Tắt 2FA</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn--primary mt-4 w-40"
          disabled={enableMutation.isPending}
          data-loading={enableMutation.isPending}
          onClick={() => enableMutation.mutate()}
        >
          <span className="btn-label">Bật 2FA</span>
        </button>
      )}
    </div>
  );
}

