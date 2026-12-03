import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { Lock } from "lucide-react";
import { authControllerChangePassword } from "@/api/hooks";
import { errorMessage } from "@/features/auth/context/AuthContext";
import { tr } from '@/lib/i18n';

export function PasswordSection() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: (body: { oldPassword: string; newPassword: string }) =>
      authControllerChangePassword(body),
    onSuccess: () => {
      toast.success(tr('account.da_doi_mat_khau_thanh_cong'));
      setOldPassword("");
      setNewPassword("");
      setConfirm("");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = () => {
    if (newPassword.length < 6) {
      setError(tr('account.mat_khau_moi_toi_thieu_6'));
      return;
    }
    if (newPassword !== confirm) {
      setError(tr('account.xac_nhan_mat_khau_khong_khop'));
      return;
    }
    setError(null);
    mutation.mutate({ oldPassword, newPassword });
  };

  return (
    <div className="mt-4 rounded-sm bg-white p-6 shadow-[var(--shadow-card)]">
      <h2 className="flex items-center gap-2 text-base font-bold text-ink">
        <Lock size={16} className="text-accent" aria-hidden />
        {tr('account.doi_mat_khau')}
      </h2>
      <div className="mt-4 flex max-w-md flex-col gap-4">
        <input
          className="input"
          type="password"
          placeholder={tr('account.mat_khau_hien_tai')}
          value={oldPassword}
          onChange={(e) => setOldPassword(e.target.value)}
          autoComplete="current-password"
        />
        <input
          className="input"
          type="password"
          placeholder={tr('account.mat_khau_moi_toi_thieu_6_2')}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          autoComplete="new-password"
        />
        <input
          className="input"
          type="password"
          placeholder={tr('account.nhap_lai_mat_khau_moi')}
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
          <span className="btn-label">{tr('account.cap_nhat')}</span>
        </button>
        <p className="text-xs leading-relaxed text-ink-soft">
          {tr('account.sau_khi_doi_mat_khau_ban')}
        </p>
      </div>
    </div>
  );
}

