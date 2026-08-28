import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../auth/AuthContext';
import { AuthHero } from '../../components/AuthHero';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { GoogleButton } from '../../components/GoogleButton';

const loginSchema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const [totpRequired, setTotpRequired] = useState(false);
  const [tempCredentials, setTempCredentials] = useState<LoginForm | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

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

  const onTotpSubmit = async (values: { code: string }) => {
    if (!tempCredentials) return;
    try {
      await login({ ...tempCredentials, totpCode: values.code });
    } catch (err) {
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
      lede="Đăng nhập để mua sắm, theo dõi đơn hàng và quản lý thông tin cá nhân của bạn."
    >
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
        <Field
          label="Mật khẩu"
          type="password"
          autoComplete="current-password"
          placeholder="••••••"
          error={errors.password?.message}
          {...register('password')}
        />
        <Button type="submit" wide loading={isSubmitting} className="mt-1">
          Đăng nhập
        </Button>
      </form>

      {/* divider + Google */}
      <div className="mt-6 flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs text-ink-soft">hoặc</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="mt-4">
        <GoogleButton />
      </div>

      <p className="mt-5 text-right text-sm text-ink-soft">
        Bạn chưa có tài khoản?{' '}
        <Link
          to="/register"
          className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          Đăng ký
        </Link>
      </p>
    </AuthHero>
  );
}
