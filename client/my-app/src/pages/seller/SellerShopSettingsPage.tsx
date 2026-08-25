import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { MapPin, Save, Store } from 'lucide-react';
import axios from 'axios';
import { errorMessage } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';

type ShopSettings = {
  id: number;
  shopName?: string | null;
  address?: string | null;
  citizenId?: string | null;
};

const getShopSettings = (): Promise<ShopSettings> =>
  axios.get('/profile/shop-settings').then((r) => r.data);

const putShopSettings = (body: Record<string, string | undefined>) =>
  axios.put('/profile/shop-settings', body).then((r) => r.data);

const schema = z.object({
  shopName: z.string().optional().or(z.literal('')),
  address: z.string().optional(),
  citizenId: z.string().optional(),
});

type Form = z.infer<typeof schema>;

export function SellerShopSettingsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['shopSettings'],
    queryFn: getShopSettings,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { shopName: '', address: '', citizenId: '' },
  });

  useEffect(() => {
    if (data) {
      reset({
        shopName: data.shopName ?? '',
        address: data.address ?? '',
        citizenId: data.citizenId ?? '',
      });
    }
  }, [data, reset]);

  const mutation = useMutation({
    mutationFn: putShopSettings,
    onSuccess: () => {
      toast.success('Cập nhật thông tin shop thành công');
      queryClient.invalidateQueries({ queryKey: ['shopSettings'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onSubmit = (values: Form) => {
    const payload: Record<string, string | undefined> = {};
    if (values.shopName) payload.shopName = values.shopName;
    if (values.address !== undefined) payload.address = values.address;
    if (values.citizenId !== undefined) payload.citizenId = values.citizenId;
    if (Object.keys(payload).length === 0) {
      toast.error('Vui lòng nhập ít nhất một trường');
      return;
    }
    mutation.mutate(payload);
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
        <p className="mt-1 text-sm text-ink-soft">Quản lý thông tin gian hàng của bạn</p>
      </div>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center gap-2">
            <Store size={18} className="text-accent" />
            <h2 className="font-semibold text-ink">Thông tin shop</h2>
          </div>
          <div className="space-y-4">
            <Field
              label="Tên shop"
              error={errors.shopName?.message}
              {...register('shopName')}
            />
            <Field
              label="Số CMND/CCCD"
              placeholder="Dùng để xác thực danh tính"
              error={errors.citizenId?.message}
              {...register('citizenId')}
            />
          </div>
        </section>
        <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
          <div className="mb-4 flex items-center gap-2">
            <MapPin size={18} className="text-accent" />
            <h2 className="font-semibold text-ink">Địa chỉ kho hàng</h2>
          </div>
          <Field
            label="Địa chỉ"
            placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
            error={errors.address?.message}
            {...register('address')}
          />
        </section>
        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={!isDirty || mutation.isPending}
            className="flex items-center gap-2"
          >
            <Save size={15} />
            {mutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
          </Button>
        </div>
      </form>
    </div>
  );
}