import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { authControllerRegisterSeller } from '../api/hooks';
import { tokenStore } from '../api/token';
import { errorMessage } from '../auth/AuthContext';
import { AuthHero } from '../components/AuthHero';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const registerSellerSchema = z
  .object({
    shopName: z.string().min(2, 'Tên cửa hàng tối thiểu 2 ký tự'),
    name: z.string().min(1, 'Vui lòng nhập tên'),
    email: z.string().min(1, 'Vui lòng nhập email').email('Email không hợp lệ'),
    phoneNumber: z
      .string()
      .min(10, 'Số điện thoại tối thiểu 10 số')
      .max(15, 'Số điện thoại tối đa 15 số'),
    citizenId: z
      .string()
      .min(9, 'Số CCCD/CMND tối thiểu 9 ký tự')
      .max(12, 'Số CCCD/CMND tối đa 12 ký tự'),
    address: z.string().min(5, 'Địa chỉ tối thiểu 5 ký tự'),
    password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
    confirmPassword: z.string().min(6, 'Xác nhận mật khẩu tối thiểu 6 ký tự'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Mật khẩu xác nhận không khớp',
    path: ['confirmPassword'],
  });

type RegisterSellerForm = z.infer<typeof registerSellerSchema>;

export function RegisterSellerPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterSellerForm>({ resolver: zodResolver(registerSellerSchema) });

  const registerSellerMutation = useMutation({
    mutationFn: (body: RegisterSellerForm) => authControllerRegisterSeller(body),
    onSuccess: ({ data }) => {
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      queryClient.setQueryData(['profile'], { data: data.user });
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Đăng ký bán hàng thành công! Chào mừng đến kênh người bán');
      navigate('/seller', { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onSubmit = async (values: RegisterSellerForm) => {
    await registerSellerMutation.mutateAsync(values);
  };

  return (
    <AuthHero
      title="Đăng ký bán hàng"
      lede="Mở cửa hàng ngay trên sàn — quản lý sản phẩm, đơn hàng và doanh thu."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <Field
          label="Tên cửa hàng"
          placeholder="vd: Cửa hàng Minh Houseware"
          error={errors.shopName?.message}
          {...register('shopName')}
        />
        <Field
          label="Họ tên người đăng ký"
          autoComplete="name"
          placeholder="nguyễn văn a"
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
            label="Số điện thoại"
            type="tel"
            autoComplete="tel"
            placeholder="0912 345 678"
            error={errors.phoneNumber?.message}
            {...register('phoneNumber')}
          />
        </div>
        <Field
          label="Số CCCD / CMND"
          autoComplete="off"
          placeholder="Số căn cước công dân (9–12 số)"
          error={errors.citizenId?.message}
          {...register('citizenId')}
        />
        <Field
          label="Địa chỉ kho / kinh doanh"
          autoComplete="street-address"
          placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành"
          error={errors.address?.message}
          {...register('address')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>

        <p className="rounded-sm bg-accent-soft px-3 py-2 text-xs leading-relaxed text-accent">
          Thông tin trên dùng để xác minh danh tính người bán — vui lòng khai
          báo chính xác.
        </p>

        <Button
          type="submit"
          wide
          loading={registerSellerMutation.isPending}
          className="mt-1"
        >
          Đăng ký bán hàng
        </Button>
      </form>

      <p className="mt-5 text-right text-sm text-ink-soft">
        Chỉ muốn mua sắm?{' '}
        <Link
          to="/register"
          className="font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors hover:decoration-accent"
        >
          Đăng ký tài khoản người mua
        </Link>
      </p>
    </AuthHero>
  );
}
