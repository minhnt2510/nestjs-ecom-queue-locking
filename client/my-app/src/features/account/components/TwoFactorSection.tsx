import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Shield } from "lucide-react";
import {
  authControllerActivate2fa,
  authControllerDisable2fa,
  authControllerEnable2fa,
} from "../../../api/hooks";
import { errorMessage } from "../../auth/lib/AuthContext";

export function TwoFactorSection({ twoFactorEnabled }: { twoFactorEnabled: boolean }) {
  const queryClient = useQueryClient();
  const [enabling, setEnabling] = useState(false);
  const [secret, setSecret] = useState("");
  const [otpauthUrl, setOtpauthUrl] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const refreshProfile = () =>
    queryClient.invalidateQueries({ queryKey: ["profile"] });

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

