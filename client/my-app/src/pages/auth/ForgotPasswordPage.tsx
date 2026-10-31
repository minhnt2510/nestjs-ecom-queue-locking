import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { TriangleAlert } from 'lucide-react';
import { authControllerForgotPassword, authControllerResetPassword } from '../../api/hooks';
import { errorMessage } from '../../auth/AuthContext';
import { AuthHero } from '../../components/AuthHero';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';

const forgotSchema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
});

const resetSchema = z
  .object({
    code: z.string().length(6, 'Mã OTP gồm 6 chữ số'),
    password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'Xác nhận mật khẩu tối thiểu 6 ký tự'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Mật khẩu và xác nhận mật khẩu không khớp',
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
      toast.success(`Mã OTP đã được gửi đến ${values.email}. Vui lòng kiểm tra hộp thư.`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const onResendOtp = async () => {
    if (countdown > 0 || !targetEmail) return;
    try {
      await authControllerForgotPassword({ email: targetEmail });
      setCountdown(60);
      toast.success('Đã gửi lại mã OTP. Vui lòng kiểm tra email của bạn.');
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
      toast.success('Đặt lại mật khẩu thành công! Vui lòng đăng nhập.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <AuthHero
      title="Quên mật khẩu"
      lede={
        step === 'request'
          ? 'Nhập địa chỉ email tài khoản của bạn để nhận mã xác thực đặt lại mật khẩu.'
          : `Nhập mã OTP vừa được gửi tới ${targetEmail} và thiết lập mật khẩu mới.`
      }
    >
      {step === 'request' ? (
        <form className="flex flex-col gap-4" onSubmit={handleForgotSubmit(onSendOtp)} noValidate>
          <Field
            label="Email tài khoản"
            type="email"
            autoComplete="email"
            placeholder="ban@mail.com"
            error={forgotErrors.email?.message}
            {...registerForgot('email')}
          />
          <Button type="submit" wide loading={forgotSubmitting} className="mt-1">
            Gửi mã OTP xác nhận
          </Button>

          <p className="mt-4 text-center text-sm text-ink-soft">
            Nhớ lại mật khẩu?{' '}
            <Link
              to="/login"
              className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
            >
              Đăng nhập ngay
            </Link>
          </p>
        </form>
      ) : (
        <form className="flex flex-col gap-4" onSubmit={handleResetSubmit(onReset)} noValidate>
          <div className="rounded-lg bg-surface/80 p-3 text-xs text-ink-soft">
            Email xác thực: <span className="font-semibold text-ink">{targetEmail}</span>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="reset-otp-input">
              Mã OTP (6 chữ số)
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
                className="h-11 shrink-0 rounded-md border border-line-strong bg-white px-4 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center whitespace-nowrap shadow-sm"
              >
                {countdown > 0 ? `Gửi lại (${countdown}s)` : 'Gửi lại mã'}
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
            label="Mật khẩu mới"
            type="password"
            autoComplete="new-password"
            placeholder="Tối thiểu 6 ký tự"
            error={resetErrors.password?.message}
            {...registerReset('password')}
          />

          <Field
            label="Xác nhận mật khẩu mới"
            type="password"
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
            error={resetErrors.confirmPassword?.message}
            {...registerReset('confirmPassword')}
          />

          <Button type="submit" wide loading={resetSubmitting} className="mt-1">
            Lưu mật khẩu mới
          </Button>

          <div className="mt-3 flex justify-between items-center text-sm">
            <button
              type="button"
              onClick={() => setStep('request')}
              className="text-xs text-ink-soft hover:underline"
            >
              ← Thay đổi email
            </button>
            <Link
              to="/login"
              className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
            >
              Quay lại đăng nhập
            </Link>
          </div>
        </form>
      )}
    </AuthHero>
  );
}
