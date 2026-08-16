import type { CSSProperties } from 'react';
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
    <div className="mx-auto grid w-full max-w-6xl grid-cols-[5fr_7fr] gap-16 px-6 py-16 max-[56rem]:grid-cols-1">
      <div
        className="reveal"
        style={{ '--reveal-delay': '0ms' } as CSSProperties}
      >
        <p className="eyebrow">Tài khoản</p>
        <h1 className="display mt-6">
          Thông tin <em>cá nhân</em>
        </h1>
        <p className="lede mt-8">
          Cập nhật tên và số điện thoại để chúng tôi phục vụ bạn tốt hơn.
        </p>

        {user && (
          <div className="apparatus mt-12">
            <div className="apparatus-item">
              <span className="apparatus-key">Email</span>
              <span className="apparatus-line" aria-hidden />
              <span className="apparatus-val">{user.email}</span>
            </div>
            <div className="apparatus-item">
              <span className="apparatus-key">Trạng thái</span>
              <span className="apparatus-line" aria-hidden />
              <span className="apparatus-val">{user.status}</span>
            </div>
            <div className="apparatus-item">
              <span className="apparatus-key">Tham gia</span>
              <span className="apparatus-line" aria-hidden />
              <span className="apparatus-val">
                {new Date(user.createdAt).toLocaleDateString('vi-VN')}
              </span>
            </div>
          </div>
        )}
      </div>

      <div
        className="reveal"
        style={{ '--reveal-delay': '120ms' } as CSSProperties}
      >
        <div className="card-hairline p-8 sm:p-10">
          <p className="eyebrow">Chỉnh sửa</p>
          <form
            className="mt-6 flex flex-col gap-5"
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
            <Button type="submit" wide loading={isSubmitting}>
              Lưu thay đổi
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
