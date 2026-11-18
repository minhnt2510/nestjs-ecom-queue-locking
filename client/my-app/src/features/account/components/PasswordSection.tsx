import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { authControllerChangePassword } from "@/api/hooks";
import { errorMessage } from "@/features/auth/context/AuthContext";

export function PasswordSection() {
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

