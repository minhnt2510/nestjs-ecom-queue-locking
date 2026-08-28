import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { Save, Store, MapPin, Power } from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import {
  shopSettingsControllerUpdateMySettings,
  useShopSettingsControllerGetMySettings,
} from '../../api/hooks';

const schema = z.object({
  description: z.string().optional().nullable(),
  pickupAddress: z.string().optional().nullable(),
  vacationMode: z.boolean().optional(),
  chatEnabled: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
});

type Form = z.infer<typeof schema>;

export function SellerShopSettingsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useShopSettingsControllerGetMySettings({
    query: { select: (res: any) => res.data },
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      description: '',
      pickupAddress: '',
      vacationMode: false,
      chatEnabled: true,
      notificationsEnabled: true,
    },
  });

  useEffect(() => {
    if (data) {
      reset({
        description: data.description ?? '',
        pickupAddress: data.pickupAddress ?? '',
        vacationMode: data.vacationMode ?? false,
        chatEnabled: data.chatEnabled ?? true,
        notificationsEnabled: data.notificationsEnabled ?? true,
      });
    }
  }, [data, reset]);

  const mutation = useMutation({
    mutationFn: (values: Form) => shopSettingsControllerUpdateMySettings(values),
    onSuccess: () => {
      toast.success('Cập nhật cài đặt shop thành công');
      queryClient.invalidateQueries({ queryKey: ['/shop-settings/my-settings'] });
    },
    onError: (err: any) => toast.error(errorMessage(err)),
  });

  const onSubmit = (values: Form) => {
    mutation.mutate(values);
  };

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center text-ink-soft">
        Đang tải...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink">Cài đặt shop</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Thiết lập thông tin, địa chỉ lấy hàng và các cấu hình khác
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Basic Info */}
        <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center gap-2">
            <Store size={18} className="text-accent" />
            <h2 className="font-semibold text-ink">Mô tả gian hàng</h2>
          </div>
          <Field
            label="Mô tả shop"
            placeholder="Giới thiệu ngắn gọn về gian hàng của bạn"
            error={errors.description?.message}
            {...register('description')}
          />
        </section>

        {/* Shipping & Address */}
        <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center gap-2">
            <MapPin size={18} className="text-accent" />
            <h2 className="font-semibold text-ink">Địa chỉ lấy hàng (Kho)</h2>
          </div>
          <Field
            label="Địa chỉ lấy hàng"
            placeholder="Nhập địa chỉ chi tiết để shipper đến lấy hàng"
            error={errors.pickupAddress?.message}
            {...register('pickupAddress')}
          />
        </section>

        {/* Advanced Settings */}
        <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center gap-2">
            <Power size={18} className="text-accent" />
            <h2 className="font-semibold text-ink">Thiết lập trạng thái</h2>
          </div>
          
          <div className="space-y-4">
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-accent focus:ring-accent"
                {...register('vacationMode')}
              />
              <span className="text-sm font-medium text-ink">
                Chế độ Tạm nghỉ (Vacation Mode)
              </span>
            </label>
            <p className="pl-7 text-xs text-ink-soft">
              Bật chế độ này để ẩn toàn bộ sản phẩm và thông báo cho người mua bạn đang tạm nghỉ.
            </p>

            <label className="mt-4 flex items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-accent focus:ring-accent"
                {...register('chatEnabled')}
              />
              <span className="text-sm font-medium text-ink">
                Cho phép Chat
              </span>
            </label>
            
            <label className="mt-4 flex items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-accent focus:ring-accent"
                {...register('notificationsEnabled')}
              />
              <span className="text-sm font-medium text-ink">
                Bật Thông báo
              </span>
            </label>
          </div>
        </section>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={!isDirty || mutation.isPending}
            className="flex items-center gap-2"
          >
            <Save size={15} />
            {mutation.isPending ? 'Đang lưu...' : 'Lưu cài đặt'}
          </Button>
        </div>
      </form>
    </div>
  );
}
