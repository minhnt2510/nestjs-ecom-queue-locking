import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { MapPin, Plus, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  addressControllerCreate,
  addressControllerFindAll,
  addressControllerRemove,
  addressControllerUpdate,
  areaControllerList,
} from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { tr } from '@/lib/i18n';

const addressSchema = z.object({
  fullName: z.string().min(2, tr('account.ten_qua_ngan')),
  phone: z.string().min(9, tr('account.so_dien_thoai_khong_hop_le')),
  // GĐ3: chọn 1 trong 34 tỉnh/thành để tính phí ship; tên tỉnh lấy theo danh mục.
  provinceCode: z.string().min(2, tr('account.vui_long_chon_tinh_thanh_pho')),
  province: z.string().optional(),
  district: z.string().min(2, tr('account.vui_long_nhap_quan_huyen')),
  ward: z.string().min(2, tr('account.vui_long_nhap_phuong_xa')),
  detail: z.string().min(2, tr('account.vui_long_nhap_dia_chi_cu')),
  isDefault: z.boolean().optional(),
});
type AddressForm = z.infer<typeof addressSchema>;

export function AddressesPage() {
  const queryClient = useQueryClient();
  const [editingId, setEditingId] = useState<number | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const addressesQuery = useQuery({
    // Dùng chung khóa cache với useAddressControllerFindAll (giỏ hàng) -> lưu nguyên AxiosResponse, bóc bằng select.
    queryKey: ['/addresses'],
    queryFn: ({ signal }) => addressControllerFindAll({ signal }),
    select: (res) => res.data,
  });
  const rawAddresses = addressesQuery.data;
  const addresses: any[] = Array.isArray(rawAddresses)
    ? rawAddresses
    : Array.isArray((rawAddresses as any)?.data)
    ? (rawAddresses as any).data
    : [];
  const { data: areas = [] } = useQuery({
    queryKey: ['/areas'],
    queryFn: async () => (await areaControllerList()).data,
    staleTime: 600_000,
  });
  const withName = (data: AddressForm) => ({
    ...data,
    province: areas.find((a) => a.code === data.provinceCode)?.name ?? data.province ?? '',
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['/addresses'] });
  const createMut = useMutation({ mutationFn: (data: AddressForm) => addressControllerCreate(withName(data)), onSuccess: invalidate });
  const updateMut = useMutation({ mutationFn: ({ id, data }: { id: number; data: AddressForm }) => addressControllerUpdate(id, withName(data)), onSuccess: invalidate });
  const removeMut = useMutation({ mutationFn: (id: number) => addressControllerRemove(id), onSuccess: invalidate });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddressForm>({
    resolver: zodResolver(addressSchema),
  });

  const handleAddNew = () => {
    setEditingId(null);
    reset({
      fullName: '',
      phone: '',
      provinceCode: '',
      province: '',
      district: '',
      ward: '',
      detail: '',
      isDefault: addresses.length === 0,
    });
    setIsAdding(true);
  };

  const handleEdit = (addr: any) => {
    setEditingId(addr.id);
    reset({
      fullName: addr.fullName,
      phone: addr.phone,
      provinceCode: addr.provinceCode ?? '',
      province: addr.province,
      district: addr.district,
      ward: addr.ward,
      detail: addr.detail,
      isDefault: addr.isDefault,
    });
    setIsAdding(true);
  };

  const handleDelete = (id: number) => {
    if (!confirm(tr('account.ban_co_chac_muon_xoa_dia'))) return;
    removeMut.mutate(
      id,
      {
        onSuccess: () => {
          toast.success(tr('account.xoa_dia_chi_thanh_cong'));
        },
      },
    );
  };

  const onSubmit = (data: AddressForm) => {
    if (editingId) {
      updateMut.mutate(
        { id: editingId, data },
        {
          onSuccess: () => {
            toast.success(tr('account.cap_nhat_dia_chi_thanh_cong'));
            setIsAdding(false);
            setEditingId(null);
          },
        },
      );
    } else {
      createMut.mutate(
        data,
        {
          onSuccess: () => {
            toast.success(tr('account.them_dia_chi_thanh_cong'));
            setIsAdding(false);
          },
        },
      );
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex flex-col md:flex-row gap-6">
        {/* Sidebar */}
        <div className="w-full shrink-0 md:w-60">
          <div className="rounded-sm border border-line bg-white py-2">
            <a href="/profile" className="flex items-center gap-2 px-4 py-3 text-sm text-ink-soft hover:bg-paper-emit">
              <User size={18} /> {tr('account.ho_so')}
            </a>
            <div className="flex items-center gap-2 bg-paper-emit px-4 py-3 text-sm font-medium text-ink">
              <MapPin size={18} className="text-ink-soft" /> {tr('account.so_dia_chi')}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 rounded-sm border border-line bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-line px-6 py-4">
            <h1 className="text-lg font-medium text-ink">{tr('account.dia_chi_cua_toi')}</h1>
            {!isAdding && (
              <Button onClick={handleAddNew} disabled={addresses.length >= 10}>
                <Plus size={16} className="mr-2" /> {tr('account.them_dia_chi_moi')}
              </Button>
            )}
          </div>

          <div className="p-6">
            {isAdding ? (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="mb-1 block text-sm">{tr('account.ho_va_ten')}</label>
                    <input {...register('fullName')} className="w-full rounded-sm border px-3 py-2 text-sm" />
                    {errors.fullName && <p className="text-xs text-accent">{errors.fullName.message}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">{tr('account.so_dien_thoai')}</label>
                    <input {...register('phone')} className="w-full rounded-sm border px-3 py-2 text-sm" />
                    {errors.phone && <p className="text-xs text-accent">{errors.phone.message}</p>}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="mb-1 block text-sm">{tr('account.tinh_thanh_pho')}</label>
                    <select {...register('provinceCode')} className="w-full rounded-sm border px-3 py-2 text-sm">
                      <option value="">{tr('account.chon_tinh_thanh')}</option>
                      {areas.map((a) => (
                        <option key={a.code} value={a.code}>{a.name}</option>
                      ))}
                    </select>
                    {errors.provinceCode && <p className="text-xs text-accent">{errors.provinceCode.message}</p>}
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">{tr('account.quan_huyen')}</label>
                    <input {...register('district')} className="w-full rounded-sm border px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm">{tr('account.phuong_xa')}</label>
                    <input {...register('ward')} className="w-full rounded-sm border px-3 py-2 text-sm" />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-sm">{tr('account.dia_chi_cu_the')}</label>
                  <textarea {...register('detail')} className="w-full rounded-sm border px-3 py-2 text-sm" rows={2} />
                  {errors.detail && <p className="text-xs text-accent">{errors.detail.message}</p>}
                </div>

                <div className="flex items-center gap-2">
                  <input type="checkbox" id="isDefault" {...register('isDefault')} />
                  <label htmlFor="isDefault" className="text-sm">{tr('account.dat_lam_dia_chi_mac_dinh')}</label>
                </div>

                <div className="flex justify-end gap-2 pt-4">
                  <Button type="button" variant="ghost" onClick={() => setIsAdding(false)}>{tr('account.huy')}</Button>
                  <Button type="submit" disabled={isSubmitting}>{tr('account.luu_dia_chi')}</Button>
                </div>
              </form>
            ) : addresses.length === 0 ? (
              <div className="py-12 text-center text-ink-soft">
                <MapPin size={48} className="mx-auto mb-4 text-line-strong" />
                <p>{tr('account.ban_chua_co_dia_chi_nao')}</p>
              </div>
            ) : (
              <div className="space-y-4">
                {addresses.map((addr) => (
                  <div key={addr.id} className="flex items-start justify-between rounded-sm border border-line p-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink">{addr.fullName}</span>
                        <span className="text-ink-soft">|</span>
                        <span className="text-ink-soft">{addr.phone}</span>
                      </div>
                      <div className="mt-1 text-sm text-ink-soft">
                        {addr.detail}
                      </div>
                      <div className="text-sm text-ink-soft">
                        {addr.ward}, {addr.district}, {addr.province}
                      </div>
                      {addr.isDefault && (
                        <span className="mt-2 inline-block border border-accent px-1.5 py-0.5 text-xs text-accent">
                          {tr('account.mac_dinh')}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleEdit(addr)} className="text-ink hover:underline">{tr('account.sua')}</button>
                      {!addr.isDefault && (
                        <button onClick={() => handleDelete(addr.id)} className="text-accent hover:underline">{tr('account.xoa')}</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
