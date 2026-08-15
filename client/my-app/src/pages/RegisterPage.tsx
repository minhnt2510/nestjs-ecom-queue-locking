import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../auth/AuthContext';
import { AuthHero } from '../components/AuthHero';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const registerSchema = z
  .object({
    name: z.string().min(1, 'vui lòng nhập tên'),
    email: z.string().min(1, 'vui lòng nhập email').email('email không hợp lệ'),
    phoneNumber: z
      .string()
      .min(10, 'số điện thoại tối thiểu 10 số')
      .max(15, 'số điện thoại tối đa 15 số'),
    password: z.string().min(6, 'mật khẩu tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'xác nhận mật khẩu tối thiểu 6 ký tự'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

type RegisterForm = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterForm>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (values: RegisterForm) => {
    await registerAccount(values);
  };

  return (
    <div className="grid min-h-svh grid-cols-[7fr_5fr] max-[56rem]:grid-cols-1">
      <AuthHero
        title={
          <>
            tạo tài khoản <em>mới</em>
          </>
        }
        lede="đăng ký để mua sắm, theo dõi đơn hàng và nhận những ưu đãi độc quyền."
      />

      <div className="flex items-center justify-center p-8 sm:p-12 max-[56rem]:pb-16">
        <div
          className="reveal w-full max-w-md"
          style={{ '--reveal-delay': '150ms' } as CSSProperties}
        >
          <p className="eyebrow">tài khoản</p>
          <h2 className="font-display mt-2 text-2xl">đăng ký</h2>

          <form
            className="mt-8 flex flex-col gap-5"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <Field
              label="tên"
              autoComplete="name"
              placeholder="nguyễn văn a"
              error={errors.name?.message}
              {...register('name')}
            />
            <Field
              label="email"
              type="email"
              autoComplete="email"
              placeholder="ban@mail.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Field
              label="số điện thoại"
              type="tel"
              autoComplete="tel"
              placeholder="0912 345 678"
              error={errors.phoneNumber?.message}
              {...register('phoneNumber')}
            />
            <Field
              label="mật khẩu"
              type="password"
              autoComplete="new-password"
              placeholder="••••••"
              error={errors.password?.message}
              {...register('password')}
            />
            <Field
              label="xác nhận mật khẩu"
              type="password"
              autoComplete="new-password"
              placeholder="••••••"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
            <Button type="submit" wide loading={isSubmitting}>
              đăng ký
            </Button>
          </form>

          <p className="mt-6 text-sm text-ink-soft">
            đã có tài khoản?{' '}
            <Link
              to="/login"
              className="text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
            >
              đăng nhập
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
