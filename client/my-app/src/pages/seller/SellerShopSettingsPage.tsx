import { ShopCollectionsEditor } from '../../components/seller/ShopCollectionsEditor';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { z } from 'zod';
import { Save, Store, MapPin, Power } from 'lucide-react';
import { errorMessage } from '../../auth/AuthContext';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import {
  areaControllerList,
  shopSettingsControllerUpdateMySettings,
  useShopSettingsControllerGetMySettings,
} from '../../api/hooks';

const schema = z.object({
  description: z.string().optional().nullable(),
  pickupAddress: z.string().optional().nullable(),
  // GĐ3: tỉnh lấy hàng (tính phí ship theo vùng) + cách giao
  pickupProvinceCode: z.string().optional().nullable(),
  shippingProvider: z.enum(['SIM', 'SELF']).optional(),
  vacationMode: z.boolean().optional(),
  autoHideOutOfStock: z.boolean().optional(),
  // GĐ4.4: hạn xử lý đơn của shop (giờ) — khoảng cho phép khớp SLA_LIMITS phía server
  confirmHours: z.coerce.number().int().min(4, 'Tối thiểu 4 giờ').max(72, 'Tối đa 72 giờ'),
  handoverHours: z.coerce.number().int().min(12, 'Tối thiểu 12 giờ').max(168, 'Tối đa 168 giờ'),
  chatEnabled: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
});

type Form = z.infer<typeof schema>;

export function SellerShopSettingsPage() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useShopSettingsControllerGetMySettings({
    query: { select: (res: any) => res.data },
  });

  const { data: areas = [] } = useQuery({
    queryKey: ['/areas'],
    queryFn: () => areaControllerList().then((r) => r.data),
    staleTime: 600_000,
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<z.input<typeof schema>, unknown, Form>({
    resolver: zodResolver(schema),
    defaultValues: {
      description: '',
      pickupAddress: '',
      pickupProvinceCode: '',
      shippingProvider: 'SIM',
      vacationMode: false,
      autoHideOutOfStock: false,
      confirmHours: 24,
      handoverHours: 48,
      chatEnabled: true,
      notificationsEnabled: true,
    },
  });

  useEffect(() => {
    if (data) {
      reset({
        description: data.description ?? '',
        pickupAddress: data.pickupAddress ?? '',
        pickupProvinceCode: data.pickupProvinceCode ?? '',
        shippingProvider: data.shippingProvider ?? 'SIM',
        vacationMode: data.vacationMode ?? false,
        autoHideOutOfStock: data.autoHideOutOfStock ?? false,
        confirmHours: data.confirmHours ?? 24,
        handoverHours: data.handoverHours ?? 48,
        chatEnabled: data.chatEnabled ?? true,
        notificationsEnabled: data.notificationsEnabled ?? true,
      });
    }
  }, [data, reset]);

  const mutation = useMutation({
    mutationFn: (values: Form) =>
      shopSettingsControllerUpdateMySettings({ ...values, pickupProvinceCode: values.pickupProvinceCode || null }),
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
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Tỉnh/thành lấy hàng</span>
              <select className="input w-full" {...register('pickupProvinceCode')}>
                <option value="">-- Chọn tỉnh/thành --</option>
                {areas.map((a) => (
                  <option key={a.code} value={a.code}>{a.name}</option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-ink-soft">Dùng để tính phí ship: cùng tỉnh / cùng miền / khác miền.</span>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Cách giao hàng</span>
              <select className="input w-full" {...register('shippingProvider')}>
                <option value="SIM">Qua hãng vận chuyển (mô phỏng)</option>
                <option value="SELF">Shop tự giao</option>
              </select>
              <span className="mt-1 block text-xs text-ink-soft">Qua hãng: tạo vận đơn, trạng thái đơn tự cập nhật theo hành trình.</span>
            </label>
          </div>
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

            <label className="mt-4 flex items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-accent focus:ring-accent"
                {...register('autoHideOutOfStock')}
              />
              <span className="text-sm font-medium text-ink">Tự ẩn sản phẩm khi hết hàng</span>
            </label>
            <p className="pl-7 text-xs text-ink-soft">
              Mọi phân loại về 0 thì sản phẩm tạm ẩn khỏi sàn; nhập hàng lại thì tự hiện. Sản phẩm bạn tự ẩn không bị ảnh hưởng.
            </p>
          </div>
        </section>

        <section className="rounded-xl bg-white p-6 shadow-[var(--shadow-card)]">
          <h2 className="mb-1 font-semibold text-ink">Hạn xử lý đơn</h2>
          <p className="mb-4 text-xs text-ink-soft">
            Đơn sắp đến hạn (còn dưới 1/4 thời gian) hiện màu vàng ở trang Đơn hàng. Đơn quá hạn xác nhận sẽ bị hệ thống tự hủy.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Xác nhận đơn trong (giờ)</span>
              <input type="number" min={4} max={72} className="input w-full" {...register('confirmHours')} />
              <span className="mt-1 block text-xs text-ink-soft">Tính từ lúc người mua đặt · 4–72 giờ</span>
              {errors.confirmHours && <span className="mt-1 block text-xs text-error">{errors.confirmHours.message}</span>}
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium text-ink">Bàn giao vận chuyển trong (giờ)</span>
              <input type="number" min={12} max={168} className="input w-full" {...register('handoverHours')} />
              <span className="mt-1 block text-xs text-ink-soft">Tính từ lúc xác nhận · 12–168 giờ</span>
              {errors.handoverHours && <span className="mt-1 block text-xs text-error">{errors.handoverHours.message}</span>}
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

      {/* GĐ7.7: bộ sưu tập (lưu riêng, ngoài form cài đặt) */}
      <ShopCollectionsEditor />
    </div>
  );
}
