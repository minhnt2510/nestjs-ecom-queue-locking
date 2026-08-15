import type { CSSProperties } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAuth, errorMessage } from '../auth/AuthContext';
import { profileControllerUpdateProfile } from '../api/profile/profile';
import type { ProfileControllerUpdateProfileBody } from '../api/schemas';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';

const profileSchema = z
  .object({
    name: z.string().min(1, 'vui lòng nhập tên'),
    phoneNumber: z.string(),
  })
  .refine(
    (d) =>
      d.phoneNumber.trim() === '' ||
      (d.phoneNumber.trim().length >= 10 && d.phoneNumber.trim().length <= 15),
    {
      message: 'số điện thoại từ 10 đến 15 số',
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
      toast.success('đã lưu thông tin cá nhân');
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
        <p className="eyebrow">tài khoản</p>
        <h1 className="display mt-6">
          thông tin <em>cá nhân</em>
        </h1>
        <p className="lede mt-8">
          cập nhật tên và số điện thoại để chúng tôi phục vụ bạn tốt hơn.
        </p>

        {user && (
          <div className="apparatus mt-12">
            <div className="apparatus-item">
              <span className="apparatus-key">email</span>
              <span className="apparatus-line" aria-hidden />
              <span className="apparatus-val">{user.email}</span>
            </div>
            <div className="apparatus-item">
              <span className="apparatus-key">trạng thái</span>
              <span className="apparatus-line" aria-hidden />
              <span className="apparatus-val">{user.status}</span>
            </div>
            <div className="apparatus-item">
              <span className="apparatus-key">tham gia</span>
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
          <p className="eyebrow">chỉnh sửa</p>
          <form
            className="mt-6 flex flex-col gap-5"
            onSubmit={handleSubmit(onSubmit)}
            noValidate
          >
            <Field
              label="tên"
              autoComplete="name"
              error={errors.name?.message}
              {...register('name')}
            />
            <Field
              label="số điện thoại"
              type="tel"
              autoComplete="tel"
              helper="để trống nếu không thay đổi"
              error={errors.phoneNumber?.message}
              {...register('phoneNumber')}
            />
            <Button type="submit" wide loading={isSubmitting}>
              lưu thay đổi
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
