import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/features/auth/context/AuthContext';
import { AuthHero } from '@/features/auth/components/AuthHero';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { GoogleButton } from '@/features/auth/components/GoogleButton';
import { tr } from '@/lib/i18n';

const registerSchema = z
  .object({
    name: z.string().min(1, tr('auth.vui_long_nhap_ten')),
    email: z.string().min(1, tr('auth.vui_long_nhap_email')).email(tr('auth.email_khong_hop_le')),
    phoneNumber: z
      .string()
      .min(10, tr('auth.so_dien_thoai_toi_thieu_10'))
      .max(15, tr('auth.so_dien_thoai_toi_da_15')),
    password: z.string().min(6, tr('auth.mat_khau_toi_thieu_6_ky')),
    confirmPassword: z.string().min(6, tr('auth.xac_nhan_mat_khau_toi_thieu')),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: tr('auth.mat_khau_xac_nhan_khong_khop'),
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
      title={tr('auth.dang_ky')}
      lede={tr('auth.dang_ky_de_mua_sam_theo')}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <Field
          label={tr('auth.ten')}
          autoComplete="name"
          placeholder={tr('auth.nguyen_van_a')}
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
          label={tr('auth.so_dien_thoai')}
          type="tel"
          autoComplete="tel"
          placeholder="0912 345 678"
          error={errors.phoneNumber?.message}
          {...register('phoneNumber')}
        />
        <Field
          label={tr('auth.mat_khau')}
          type="password"
          autoComplete="new-password"
          placeholder="••••••"
          error={errors.password?.message}
          {...register('password')}
        />
        <Field
          label={tr('auth.xac_nhan_mat_khau')}
          type="password"
          autoComplete="new-password"
          placeholder="••••••"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" wide loading={isSubmitting} className="mt-1">
          {tr('auth.dang_ky')}
        </Button>
      </form>

      <p className="mt-3 text-center text-sm text-ink-soft">
        {tr('auth.muon_mo_cua_hang_tren_san')}{' '}
        <Link
          to="/register-seller"
          className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          {tr('auth.dang_ky_ban_hang')}
        </Link>
      </p>

      {/* divider + Google */}
      <div className="mt-6 flex items-center gap-3" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        <span className="text-xs text-ink-soft">{tr('auth.hoac')}</span>
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="mt-4">
        <GoogleButton />
      </div>

      <p className="mt-5 text-right text-sm text-ink-soft">
        {tr('auth.da_co_tai_khoan')}{' '}
        <Link
          to="/login"
          className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          {tr('auth.dang_nhap')}
        </Link>
      </p>
    </AuthHero>
  );
}
