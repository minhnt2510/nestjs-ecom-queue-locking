import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { TriangleAlert } from 'lucide-react';
import { useAuth, errorMessage } from '@/features/auth/context/AuthContext';
import { authControllerSendOtp } from '@/api/hooks';
import { AuthHero } from '@/features/auth/components/AuthHero';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { GoogleButton } from '@/features/auth/components/GoogleButton';
import { PORTALS, type Portal } from '@/features/auth/constants/portals';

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

const PORTAL_IMAGE: Record<Portal, string> = {
  buyer: '/uploads/products/fashion_silk/silk_01.jpg',
  seller: '/uploads/feed/artisan_stories/artisan_03.jpg',
  admin: '',
};

/** Trang đăng nhập dùng chung cho 3 cổng: người mua (/login), người bán (/seller/login), quản trị (/admin/login). */
export function LoginPage({ portal = 'buyer' }: { portal?: Portal }) {
  const { login, loginWithOtp } = useAuth();
  const config = PORTALS[portal];
  const [authMode, setAuthMode] = useState<'password' | 'otp'>('password');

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

  const onSubmit = async (values: LoginForm) => {
    try {
      await login(values, portal);
    } catch {
      // Lỗi đã báo bằng toast trong AuthContext
    }
  };

  const onOtpSubmit = async (values: OtpLoginForm) => {
    try {
      await loginWithOtp(
        {
          email: values.email,
          code: values.code,
        },
        portal,
      );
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

  return (
    <AuthHero
      key={portal}
      eyebrow={portal === 'buyer' ? undefined : config.label}
      title={config.title}
      lede={config.lede}
      statement={config.statement}
      image={PORTAL_IMAGE[portal] || undefined}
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
                className="btn btn--ghost shrink-0 text-xs px-4"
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

      {/* Google chỉ dành cho người mua (tài khoản Google tạo mới luôn là BUYER) */}
      {portal === 'buyer' && (
        <>
          <div className="mt-6 flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-line" />
            <span className="text-xs text-ink-soft">hoặc</span>
            <span className="h-px flex-1 bg-line" />
          </div>
          <div className="mt-4">
            <GoogleButton />
          </div>
        </>
      )}

      {portal !== 'admin' && (
        <p className="mt-5 text-right text-sm text-ink-soft">
          {portal === 'seller' ? 'Chưa có shop?' : 'Chưa có tài khoản?'}{' '}
          <Link
            to={portal === 'seller' ? '/register-seller' : '/register'}
            className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
          >
            {portal === 'seller' ? 'Đăng ký bán hàng' : 'Đăng ký'}
          </Link>
        </p>
      )}
    </AuthHero>
  );
}
