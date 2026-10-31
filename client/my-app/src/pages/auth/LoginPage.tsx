import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { TriangleAlert } from 'lucide-react';
import { useAuth, errorMessage } from '../../auth/AuthContext';
import { authControllerSendOtp } from '../../api/hooks';
import { AuthHero } from '../../components/AuthHero';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { GoogleButton } from '../../components/GoogleButton';

const loginSchema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

const otpLoginSchema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
  code: z.string().length(6, 'Mã OTP gồm 6 chữ số'),
});

type LoginForm = z.infer<typeof loginSchema>;
type OtpLoginForm = z.infer<typeof otpLoginSchema>;

export function LoginPage() {
  const { login, loginWithOtp } = useAuth();
  const [authMode, setAuthMode] = useState<'password' | 'otp'>('password');
  const [totpRequired, setTotpRequired] = useState(false);
  const [tempCredentials, setTempCredentials] = useState<LoginForm | null>(null);

  // OTP cooldown
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setInterval(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearInterval(timer);
  }, [otpCooldown]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const {
    register: registerOtpLogin,
    handleSubmit: handleOtpLoginSubmit,
    watch: watchOtpLogin,
    formState: { errors: otpErrors, isSubmitting: otpSubmitting },
  } = useForm<OtpLoginForm>({ resolver: zodResolver(otpLoginSchema) });

  const {
    register: registerTotp,
    handleSubmit: handleTotpSubmit,
    formState: { errors: totpErrors, isSubmitting: totpSubmitting },
  } = useForm<{ code: string }>({
    resolver: zodResolver(
      z.object({ code: z.string().length(6, 'Mã 2FA phải gồm 6 chữ số') })
    ),
  });

  const onSubmit = async (values: LoginForm) => {
    try {
      await login(values);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      const strMsg = Array.isArray(msg) ? msg.join('') : String(msg || '');
      if (strMsg.includes('2FA')) {
        setTotpRequired(true);
        setTempCredentials(values);
      }
    }
  };

  const onOtpSubmit = async (values: OtpLoginForm) => {
    try {
      await loginWithOtp({
        email: values.email,
        code: values.code,
      });
      toast.success('Đăng nhập thành công!');
    } catch {
      // Error is handled in context
    }
  };

  const handleSendOtp = async () => {
    const email = watchOtpLogin('email');
    if (!email || !z.string().email().safeParse(email).success) {
      toast.error('Vui lòng nhập địa chỉ email hợp lệ trước khi gửi mã OTP.');
      return;
    }
    setSendingOtp(true);
    try {
      await authControllerSendOtp({
        email,
        type: 'LOGIN_OTP',
      });
      setOtpCooldown(60);
      toast.success(`Mã OTP đã được gửi đến ${email}. Hãy kiểm tra hòm thư của bạn!`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSendingOtp(false);
    }
  };

  const onTotpSubmit = async (values: { code: string }) => {
    if (!tempCredentials) return;
    try {
      await login({ ...tempCredentials, totpCode: values.code });
    } catch {
      // Error already handled by toast in AuthContext
    }
  };

  if (totpRequired) {
    return (
      <AuthHero
        title="Xác thực 2 bước"
        lede="Vui lòng nhập mã gồm 6 chữ số từ ứng dụng xác thực của bạn."
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={handleTotpSubmit(onTotpSubmit)}
          noValidate
        >
          <Field
            label="Mã 2FA"
            type="text"
            autoComplete="one-time-code"
            placeholder="123456"
            error={totpErrors.code?.message}
            {...registerTotp('code')}
          />
          <Button type="submit" wide loading={totpSubmitting} className="mt-1">
            Xác nhận
          </Button>
          <Button
            type="button"
            variant="ghost"
            wide
            onClick={() => setTotpRequired(false)}
            disabled={totpSubmitting}
          >
            Quay lại
          </Button>
        </form>
      </AuthHero>
    );
  }

  return (
    <AuthHero
      title="Đăng nhập"
      lede="Đăng nhập để mua sắm, theo dõi đơn hàng và trải nghiệm các dịch vụ của sàn."
    >
      {/* Mode switcher */}
      <div className="mb-5 flex rounded-lg bg-surface/60 p-1 border border-line">
        <button
          type="button"
          onClick={() => setAuthMode('password')}
          className={`flex-1 rounded-md py-2 text-xs font-semibold transition-all ${
            authMode === 'password'
              ? 'bg-white text-ink shadow-sm'
              : 'text-ink-soft hover:text-ink'
          }`}
        >
          Mật khẩu
        </button>
        <button
          type="button"
          onClick={() => setAuthMode('otp')}
          className={`flex-1 rounded-md py-2 text-xs font-semibold transition-all ${
            authMode === 'otp'
              ? 'bg-white text-ink shadow-sm'
              : 'text-ink-soft hover:text-ink'
          }`}
        >
          Mã OTP Email
        </button>
      </div>

      {authMode === 'password' ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit(onSubmit)}
          noValidate
        >
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="ban@mail.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <div>
            <Field
              label="Mật khẩu"
              type="password"
              autoComplete="current-password"
              placeholder="••••••"
              error={errors.password?.message}
              {...register('password')}
            />
            <div className="mt-1 flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs text-accent hover:underline font-medium"
              >
                Quên mật khẩu?
              </Link>
            </div>
          </div>

          <Button type="submit" wide loading={isSubmitting} className="mt-1">
            Đăng nhập
          </Button>
        </form>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={handleOtpLoginSubmit(onOtpSubmit)}
          noValidate
        >
          <div className="field">
            <label className="field-label" htmlFor="otp-email-input">
              Email tài khoản
            </label>
            <div className="flex gap-2 items-stretch">
              <input
                id="otp-email-input"
                type="email"
                className="input flex-1"
                autoComplete="email"
                placeholder="ban@mail.com"
                aria-invalid={otpErrors.email ? true : undefined}
                {...registerOtpLogin('email')}
              />
              <button
                type="button"
                disabled={otpCooldown > 0 || sendingOtp}
                onClick={handleSendOtp}
                className="h-11 shrink-0 rounded-md border border-line-strong bg-white px-4 text-xs font-semibold text-ink transition-colors hover:border-ink hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 flex items-center justify-center whitespace-nowrap shadow-sm"
              >
                {sendingOtp
                  ? 'Đang gửi mã...'
                  : otpCooldown > 0
                  ? `Gửi lại (${otpCooldown}s)`
                  : 'Nhận mã OTP'}
              </button>
            </div>
            {otpErrors.email && (
              <span className="field-error" role="alert">
                <TriangleAlert size={14} aria-hidden />
                {otpErrors.email.message}
              </span>
            )}
          </div>

          <Field
            label="Mã OTP (6 chữ số)"
            type="text"
            autoComplete="one-time-code"
            placeholder="123456"
            error={otpErrors.code?.message}
            {...registerOtpLogin('code')}
          />

          <Button type="submit" wide loading={otpSubmitting} className="mt-1">
            Đăng nhập bằng mã OTP
          </Button>
        </form>
      )}

      {/* divider + Google */}
      <div className="mt-6 flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs text-ink-soft">hoặc</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="mt-4">
        <GoogleButton />
      </div>

      <div className="mt-5 flex items-center justify-between text-sm text-ink-soft">
        <Link
          to="/forgot-password"
          className="text-xs text-ink-muted hover:text-accent hover:underline"
        >
          Quên mật khẩu?
        </Link>
        <p>
          Chưa có tài khoản?{' '}
          <Link
            to="/register"
            className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
          >
            Đăng ký
          </Link>
        </p>
      </div>
    </AuthHero>
  );
}
