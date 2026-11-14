import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { authControllerRegisterSeller, authControllerUpgradeSeller } from '../../api/hooks';
import { tokenStore } from '../../api/token';
import { useAuth, errorMessage } from '../../auth/AuthContext';
import { AuthHero } from '../../components/AuthHero';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Store, Sparkles, ArrowRight, CheckCircle2 } from 'lucide-react';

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
  const { user } = useAuth();

  const upgradeMutation = useMutation({
    mutationFn: () => authControllerUpgradeSeller(),
    onSuccess: ({ data }) => {
      tokenStore.setTokens(data.accessToken, data.refreshToken);
      queryClient.invalidateQueries();
      toast.success(data.message || 'Chúc mừng! Bạn đã trở thành Người Bán.');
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
      toast.success(data.message || 'Đăng ký thành công. Vui lòng chờ quản trị viên phê duyệt.');
      navigate('/', { replace: true });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onSubmit = async (values: RegisterSellerForm) => {
    await registerSellerMutation.mutateAsync(values);
  };

  // Nếu người dùng đã đăng nhập, cung cấp luồng nâng cấp 1 chạm
  if (user) {
    const isSeller = user.role?.name === 'SELLER';
    return (
      <AuthHero
        title={isSeller ? 'Bạn đã là Người Bán' : 'Trở thành Người Bán'}
        lede={
          isSeller
            ? 'Tài khoản của bạn đã có quyền quản lý gian hàng trên sàn.'
            : 'Nâng cấp tài khoản hiện tại để mở gian hàng ngay mà không cần tạo tài khoản mới.'
        }
      >
        <div className="rounded-xl border border-line bg-paper-emit p-5 space-y-4 shadow-xs">
          <div className="flex items-center gap-3 border-b border-line pb-3">
            <div className="grid h-10 w-10 place-items-center rounded-full bg-accent/10 text-accent">
              <Store size={20} />
            </div>
            <div>
              <p className="text-xs text-ink-soft">Tài khoản hiện tại</p>
              <p className="text-sm font-bold text-ink">
                {user.name} ({user.email})
              </p>
            </div>
          </div>

          {isSeller ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-success font-medium">
                <CheckCircle2 size={16} />
                <span>Gian hàng của bạn đang hoạt động bình thường</span>
              </div>
              <Button onClick={() => navigate('/seller')} className="w-full">
                Vào Kênh Người Bán <ArrowRight size={15} className="ml-1" />
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2 text-xs text-ink-soft">
                <p className="flex items-center gap-2 text-ink font-semibold">
                  <Sparkles size={14} className="text-accent" />
                  Đặc quyền khi nâng cấp thành Người Bán:
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>Đăng bán sản phẩm xưởng may, thủ công, mỹ nghệ cao cấp</li>
                  <li>Hưởng quyền tự tạo Voucher, Flash Sale và Live Studio</li>
                  <li>Truy cập kênh tài chính doanh thu và trợ lý dữ liệu AI</li>
                </ul>
              </div>

              <Button
                onClick={() => upgradeMutation.mutate()}
                loading={upgradeMutation.isPending}
                className="w-full"
              >
                Xác nhận nâng cấp thành Người Bán <ArrowRight size={15} className="ml-1" />
              </Button>
            </div>
          )}
        </div>
      </AuthHero>
    );
  }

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
