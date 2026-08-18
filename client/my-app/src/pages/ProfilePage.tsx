import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth, errorMessage } from '../auth/AuthContext';
import { profileControllerUpdateProfile } from '../api/hooks';
import type { ProfileControllerUpdateProfileBody } from '../api/hooks';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const profileSchema = z
  .object({
    name: z.string().min(1, 'Vui lòng nhập tên'),
    phoneNumber: z.string(),
  })
  .refine(
    (d) =>
      d.phoneNumber.trim() === '' ||
      (d.phoneNumber.trim().length >= 10 && d.phoneNumber.trim().length <= 15),
    {
      message: 'Số điện thoại từ 10 đến 15 số',
      path: ['phoneNumber'],
    },
  );

type ProfileForm = z.infer<typeof profileSchema>;

export function ProfilePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const updateMutation = useMutation({
    mutationFn: (body: ProfileControllerUpdateProfileBody) =>
      profileControllerUpdateProfile(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Đã lưu thông tin cá nhân');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name ?? '',
      phoneNumber: user?.phoneNumber ?? '',
    },
  });

  const onSubmit = async (values: ProfileForm) => {
    await updateMutation.mutateAsync({
      name: values.name,
      phoneNumber: values.phoneNumber.trim() || undefined,
    });
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6">
      <h1 className="page-title">Tài khoản</h1>

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[280px_1fr]">
        {/* identity rail */}
        <aside className="overflow-hidden rounded-lg bg-white shadow-[var(--shadow-card)]">
          <div className="flex items-center gap-4 border-b border-line p-5">
            <span className="grid h-12 w-12 flex-shrink-0 place-items-center rounded-full bg-accent-soft text-lg font-bold text-accent">
              {(user?.name ?? 'U').charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">{user?.name}</p>
              <p className="truncate text-xs text-ink-soft">{user?.email}</p>
            </div>
          </div>

          <nav className="flex flex-col p-2" aria-label="Tài khoản">
            <span className="rounded-md bg-accent-soft px-3 py-2 text-sm font-semibold text-accent">
              Hồ sơ của tôi
            </span>
            <Link
              to="/orders"
              className="rounded-md px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-paper-emit hover:text-ink"
            >
              Đơn mua
            </Link>
            <Link
              to="/cart"
              className="rounded-md px-3 py-2 text-sm text-ink-soft transition-colors hover:bg-paper-emit hover:text-ink"
            >
              Giỏ hàng
            </Link>
          </nav>

          {user && (
            <dl className="space-y-2 border-t border-line p-5 text-xs text-ink-soft">
              <div className="flex justify-between gap-4">
                <dt>Trạng thái</dt>
                <dd className="font-semibold text-ink">{user.status}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>Tham gia</dt>
                <dd className="tnum font-semibold text-ink">
                  {new Date(user.createdAt).toLocaleDateString('vi-VN')}
                </dd>
              </div>
            </dl>
          )}
        </aside>

        {/* edit panel */}
        <div className="rounded-lg bg-white p-6 shadow-[var(--shadow-card)] sm:p-8">
          <h2 className="text-base font-bold text-ink">Hồ sơ của tôi</h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-soft">
            Cập nhật tên và số điện thoại để chúng tôi phục vụ bạn tốt hơn.
          </p>

          <form
            className="mt-6 flex max-w-md flex-col gap-5"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <Field
              label="Tên"
              autoComplete="name"
              error={errors.name?.message}
              {...register('name')}
            />
            <Field
              label="Số điện thoại"
              type="tel"
              autoComplete="tel"
              helper="Để trống nếu không thay đổi"
              error={errors.phoneNumber?.message}
              {...register('phoneNumber')}
            />
            <div className="mt-2">
              <Button type="submit" loading={isSubmitting}>
                Lưu thay đổi
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
