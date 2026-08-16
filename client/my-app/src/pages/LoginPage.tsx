import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../auth/AuthContext';
import { AuthHero } from '../components/AuthHero';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const loginSchema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
  password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginForm) => {
    await login(values);
  };

  return (
    <div className="grid min-h-svh grid-cols-[7fr_5fr] max-[56rem]:grid-cols-1">
      <AuthHero
        title={
          <>
            chào mừng trở <em>lại</em>
          </>
        }
        lede="Đăng nhập để tiếp tục mua sắm, theo dõi đơn hàng và quản lý thông tin cá nhân của bạn."
      />

      <div className="flex items-center justify-center p-8 sm:p-12 max-[56rem]:pb-16">
        <div
          className="reveal w-full max-w-md"
          style={{ '--reveal-delay': '150ms' } as CSSProperties}
        >
          <p className="eyebrow">Tài khoản</p>
          <h2 className="font-display mt-2 text-2xl">Đăng nhập</h2>

          <form
            className="mt-8 flex flex-col gap-5"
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
            <Button type="submit" wide loading={isSubmitting}>
              Đăng nhập
            </Button>
          </form>

          <p className="mt-6 text-sm text-ink-soft">
            Chưa có tài khoản?{' '}
            <Link
              to="/register"
              className="text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
            >
              Đăng ký
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
