import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { TriangleAlert } from 'lucide-react';
import { authControllerForgotPassword, authControllerResetPassword } from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { AuthHero } from '@/features/auth/components/AuthHero';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { tr } from '@/lib/i18n';

const forgotSchema = z.object({
  email: z.string().min(1, tr('auth.vui_long_nhap_email')).email(tr('auth.email_khong_hop_le')),
});

const resetSchema = z
  .object({
    code: z.string().length(6, tr('auth.ma_otp_gom_6_chu_so')),
    password: z.string().min(6, tr('auth.mat_khau_toi_thieu_6_ky')),
    confirmPassword: z.string().min(6, tr('auth.xac_nhan_mat_khau_toi_thieu')),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: tr('auth.mat_khau_va_xac_nhan_mat'),
    path: ['confirmPassword'],
  });

type ForgotForm = z.infer<typeof forgotSchema>;
type ResetForm = z.infer<typeof resetSchema>;

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [targetEmail, setTargetEmail] = useState('');
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const {
    register: registerForgot,
    handleSubmit: handleForgotSubmit,
    formState: { errors: forgotErrors, isSubmitting: forgotSubmitting },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotSchema),
  });

  const {
    register: registerReset,
    handleSubmit: handleResetSubmit,
    formState: { errors: resetErrors, isSubmitting: resetSubmitting },
  } = useForm<ResetForm>({
    resolver: zodResolver(resetSchema),
  });

  const onSendOtp = async (values: ForgotForm) => {
    try {
      await authControllerForgotPassword({ email: values.email });
      setTargetEmail(values.email);
      setStep('reset');
      setCountdown(60);
      toast.success(tr('auth.ma_otp_da_duoc_gui_den', { email: values.email }));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const onResendOtp = async () => {
    if (countdown > 0 || !targetEmail) return;
    try {
      await authControllerForgotPassword({ email: targetEmail });
      setCountdown(60);
      toast.success(tr('auth.da_gui_lai_ma_otp_vui'));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const onReset = async (values: ResetForm) => {
    try {
      await authControllerResetPassword({
        email: targetEmail,
        code: values.code,
        password: values.password,
        confirmPassword: values.confirmPassword,
      });
      toast.success(tr('auth.dat_lai_mat_khau_thanh_cong'));
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <AuthHero
      title={tr('auth.quen_mat_khau')}
      lede={
        step === 'request'
          ? tr('auth.nhap_dia_chi_email_tai_khoan')
          : tr('auth.nhap_ma_otp_vua_duoc_gui', { targetEmail: targetEmail })
      }
    >
      {step === 'request' ? (
        <form className="flex flex-col gap-4" onSubmit={handleForgotSubmit(onSendOtp)} noValidate>
          <Field
            label={tr('auth.email_tai_khoan')}
            type="email"
            autoComplete="email"
            placeholder="ban@mail.com"
            error={forgotErrors.email?.message}
            {...registerForgot('email')}
          />
          <Button type="submit" wide loading={forgotSubmitting} className="mt-1">
            {tr('auth.gui_ma_otp_xac_nhan')}
          </Button>

          <p className="mt-4 text-center text-sm text-ink-soft">
            {tr('auth.nho_lai_mat_khau')}{' '}
            <Link
              to="/login"
              className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
            >
              {tr('auth.dang_nhap_ngay')}
            </Link>
          </p>
        </form>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={handleResetSubmit(onReset)} noValidate>
          <div className="rounded-lg bg-surface/80 p-3 text-xs text-ink-soft">
            {tr('auth.email_xac_thuc')} <span className="font-semibold text-ink">{targetEmail}</span>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="reset-otp-input">
              {tr('auth.ma_otp_6_chu_so')}
            </label>
            <div className="flex gap-2 items-stretch">
              <input
                id="reset-otp-input"
                type="text"
                autoComplete="one-time-code"
                className="input flex-1"
                placeholder="123456"
                aria-invalid={resetErrors.code ? true : undefined}
                {...registerReset('code')}
              />
              <button
                type="button"
                disabled={countdown > 0}
                onClick={onResendOtp}
                className="btn btn--ghost shrink-0 text-xs px-4"
              >
                {countdown > 0 ? tr('auth.gui_lai_s', { countdown: countdown }) : tr('auth.gui_lai_ma')}
              </button>
            </div>
            {resetErrors.code && (
              <span className="field-error" role="alert">
                <TriangleAlert size={14} aria-hidden />
                {resetErrors.code.message}
              </span>
            )}
          </div>

          <Field
            label={tr('auth.mat_khau_moi')}
            type="password"
            autoComplete="new-password"
            placeholder={tr('auth.toi_thieu_6_ky_tu')}
            error={resetErrors.password?.message}
            {...registerReset('password')}
          />

          <Field
            label={tr('auth.xac_nhan_mat_khau_moi')}
            type="password"
            autoComplete="new-password"
            placeholder={tr('auth.nhap_lai_mat_khau_moi')}
            error={resetErrors.confirmPassword?.message}
            {...registerReset('confirmPassword')}
          />

          <Button type="submit" wide loading={resetSubmitting} className="mt-1">
            {tr('auth.doi_mat_khau_dang_nhap')}
          </Button>

          <p className="mt-4 text-center text-sm text-ink-soft">
            <Link
              to="/login"
              className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
            >
              {tr('auth.quay_lai_dang_nhap')}
            </Link>
          </p>
        </form>
      )}
    </AuthHero>
  );
}
