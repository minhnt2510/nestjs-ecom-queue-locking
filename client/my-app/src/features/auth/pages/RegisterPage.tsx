import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AuthHero } from '@/features/auth/components/AuthHero';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { GoogleButton } from '@/features/auth/components/GoogleButton';

const registerSchema = z
  .object({
    name: z.string().min(1, 'Vui lòng nhập tên'),
    email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
    phoneNumber: z
      .string()
      .min(10, 'Số điện thoại tối thiểu 10 số')
      .max(15, 'Số điện thoại tối đa 15 số'),
    password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'Xác nhận mật khẩu tối thiểu 6 ký tự'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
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
    <AuthHero
      title="Đăng ký"
      lede="Đăng ký để mua sắm, theo dõi đơn hàng và nhận những ưu đãi độc quyền."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <Field
          label="Tên"
          autoComplete="name"
          placeholder="nguyễn văn a"
          error={errors.name?.message}
          {...register('name')}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ban@mail.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Field
          label="Số điện thoại"
          type="tel"
          autoComplete="tel"
          placeholder="0912 345 678"
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
        <Field
          label="Mật khẩu"
          type="password"
          autoComplete="new-password"
          placeholder="••••••"
          error={errors.password?.message}
          {...register('password')}
        />
        <Field
          label="Xác nhận mật khẩu"
          type="password"
          autoComplete="new-password"
          placeholder="••••••"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" wide loading={isSubmitting} className="mt-1">
          Đăng ký
        </Button>
      </form>

      <p className="mt-3 text-center text-sm text-ink-soft">
        Muốn mở cửa hàng trên sàn?{' '}
        <Link
          to="/register-seller"
          className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          Đăng ký bán hàng
        </Link>
      </p>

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
        Đã có tài khoản?{' '}
        <Link
          to="/login"
          className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          Đăng nhập
        </Link>
      </p>
    </AuthHero>
  );
}
