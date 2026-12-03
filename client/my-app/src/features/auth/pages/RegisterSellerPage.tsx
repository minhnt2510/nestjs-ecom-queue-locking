import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { authControllerRegisterSeller, authControllerUpgradeSeller } from '@/api/hooks';
import { tokenStore } from '@/api/token';
import { useAuth, errorMessage } from '@/features/auth/context/AuthContext';
import { AuthHero } from '@/features/auth/components/AuthHero';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Store, Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';
import { tr } from '@/lib/i18n';

const registerSellerSchema = z
  .object({
    shopName: z.string().min(2, tr('auth.ten_cua_hang_toi_thieu_2')),
    name: z.string().min(1, tr('auth.vui_long_nhap_ten')),
    email: z.string().min(1, tr('auth.vui_long_nhap_email')).email(tr('auth.email_khong_hop_le')),
    phoneNumber: z
      .string()
      .min(10, tr('auth.so_dien_thoai_toi_thieu_10'))
      .max(15, tr('auth.so_dien_thoai_toi_da_15')),
    citizenId: z
      .string()
      .min(9, tr('auth.so_cccd_cmnd_toi_thieu_9'))
      .max(12, tr('auth.so_cccd_cmnd_toi_da_12')),
    address: z.string().min(5, tr('auth.dia_chi_toi_thieu_5_ky')),
    password: z.string().min(6, tr('auth.mat_khau_toi_thieu_6_ky')),
    confirmPassword: z.string().min(6, tr('auth.xac_nhan_mat_khau_toi_thieu')),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: tr('auth.mat_khau_xac_nhan_khong_khop'),
    path: ['confirmPassword'],
  });

type RegisterSellerForm = z.infer<typeof registerSellerSchema>;

export function RegisterSellerPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const upgradeMutation = useMutation({
    mutationFn: () => authControllerUpgradeSeller(),
    onSuccess: ({ data }) => {
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      queryClient.invalidateQueries();
      toast.success(data.message || tr('auth.chuc_mung_ban_da_tro_thanh'));
      navigate('/seller?welcome=1', { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterSellerForm>({ resolver: zodResolver(registerSellerSchema) });

  const registerSellerMutation = useMutation({
    mutationFn: (body: RegisterSellerForm) => authControllerRegisterSeller(body),
    onSuccess: ({ data }) => {
      toast.success(data.message || tr('auth.dang_ky_thanh_cong_vui_long_2'));
      navigate('/', { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onSubmit = async (values: RegisterSellerForm) => {
    await registerSellerMutation.mutateAsync(values);
  };

  // Nếu người dùng đã đăng nhập, cung cấp luồng nâng cấp 1 chạm
  if (user) {
    const isSeller = user.role === 'SELLER';
    return (
      <AuthHero
        title={isSeller ? tr('auth.ban_da_la_nguoi_ban') : tr('auth.tro_thanh_nguoi_ban')}
        lede={
          isSeller
            ? tr('auth.tai_khoan_cua_ban_da_co')
            : tr('auth.nang_cap_tai_khoan_hien_tai')
        }
      >
        <div className="rounded-xl border border-line bg-paper-emit p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-3 border-b border-line pb-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-accent/10 text-accent">
              <Store size={20} />
            </div>
            <div>
              <p className="text-xs text-ink-soft">{tr('auth.tai_khoan_hien_tai')}</p>
              <p className="text-sm font-bold text-ink">
                {user.name} ({user.email})
              </p>
            </div>
          </div>

          {isSeller ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-success font-medium">
                <CheckCircle2 size={16} />
                <span>{tr('auth.gian_hang_cua_ban_dang_hoat')}</span>
              </div>
              <Button onClick={() => navigate('/seller')} className="w-full">
                {tr('auth.vao_kenh_nguoi_ban')} <ArrowRight size={15} className="ml-1" />
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2 text-xs text-ink-soft">
                <p className="flex items-center gap-2 text-ink font-semibold">
                  <Sparkles size={14} className="text-accent" />
                  {tr('auth.dac_quyen_khi_nang_cap_thanh')}
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>{tr('auth.dang_ban_san_pham_xuong_may')}</li>
                  <li>{tr('auth.huong_quyen_tu_tao_voucher_va')}</li>
                  <li>{tr('auth.truy_cap_kenh_tai_chinh_doanh')}</li>
                </ul>
              </div>

              <Button
                onClick={() => upgradeMutation.mutate()}
                loading={upgradeMutation.isPending}
                className="w-full"
              >
                {tr('auth.xac_nhan_nang_cap_thanh_nguoi')} <ArrowRight size={15} className="ml-1" />
              </Button>
            </div>
          )}
        </div>
      </AuthHero>
    );
  }

  return (
    <AuthHero
      title={tr('auth.dang_ky_ban_hang')}
      lede={tr('auth.mo_cua_hang_ngay_tren_san')}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <Field
          label={tr('auth.ten_cua_hang')}
          placeholder={tr('auth.vd_cua_hang_minh_houseware')}
          error={errors.shopName?.message}
          {...register('shopName')}
        />
        <Field
          label={tr('auth.ho_ten_nguoi_dang_ky')}
          autoComplete="name"
          placeholder={tr('auth.nguyen_van_a')}
          error={errors.name?.message}
          {...register('name')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>
        <Field
          label={tr('auth.so_cccd_cmnd')}
          autoComplete="off"
          placeholder={tr('auth.so_can_cuoc_cong_dan_9')}
          error={errors.citizenId?.message}
          {...register('citizenId')}
        />
        <Field
          label={tr('auth.dia_chi_kho_kinh_doanh')}
          autoComplete="street-address"
          placeholder={tr('auth.so_nha_duong_phuong_xa_quan')}
          error={errors.address?.message}
          {...register('address')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>

        <p className="rounded-sm bg-accent-soft px-3 py-2 text-xs leading-relaxed text-accent">
          {tr('auth.thong_tin_tren_dung_de_xac')}
        </p>

        <Button
          type="submit"
          wide
          loading={registerSellerMutation.isPending}
          className="mt-1"
        >
          {tr('auth.dang_ky_ban_hang')}
        </Button>
      </form>

      <p className="mt-5 text-right text-sm text-ink-soft">
        {tr('auth.chi_muon_mua_sam')}{' '}
        <Link
          to="/register"
          className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          {tr('auth.dang_ky_tai_khoan_nguoi_mua')}
        </Link>
      </p>
    </AuthHero>
  );
}
