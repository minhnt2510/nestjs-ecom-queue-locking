import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { errorMessage } from '../../auth/lib/AuthContext';
import { catalogControllerAttributes, catalogControllerSaveAttributes } from '../../../api/hooks';
import { Button } from '../../../shared/ui/Button';

type Value = string | number | boolean | null;

/**
 * GĐ5.5: nhập giá trị thuộc tính theo danh mục của sản phẩm (danh mục do Admin khai báo thuộc tính — Codex A2.6).
 * Lưu riêng với form chính; đổi danh mục thì lưu sản phẩm trước rồi mới thấy thuộc tính của danh mục mới.
 */
export function ProductAttributesEditor({ productId }: { productId: number }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['/seller/catalog/products', productId, 'attributes'],
    queryFn: () => catalogControllerAttributes(productId).then((r) => r.data),
  });
  const attrs = query.data ?? [];
  const [values, setValues] = useState<Record<string, Value>>({});
  useEffect(() => {
    setValues(Object.fromEntries(attrs.map((a) => [a.code, a.value])));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- attrs suy ra từ query.data, chỉ nạp lại khi dữ liệu server đổi
  }, [query.data]);

  const save = useMutation({
    mutationFn: () =>
      catalogControllerSaveAttributes(productId, {
        values: attrs.map((a) => ({ code: a.code, value: values[a.code] === '' ? null : (values[a.code] ?? null) })),
      }),
    onSuccess: () => {
      toast.success('Đã lưu thuộc tính');
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/products', productId, 'attributes'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/products'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (query.isPending) return <p className="text-sm text-ink-soft">Đang tải thuộc tính…</p>;
  if (!attrs.length) {
    return <p className="text-sm text-ink-soft">Danh mục của sản phẩm chưa có thuộc tính nào (sàn khai báo theo từng danh mục).</p>;
  }
  const set = (code: string, v: Value) => setValues((prev) => ({ ...prev, [code]: v }));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {attrs.map((a) => (
          <label key={a.code} className="block text-sm">
            <span className="mb-1 block font-medium text-ink">
              {a.name}
              {a.unit ? ` (${a.unit})` : ''}
              {a.required && <span className="text-error"> *</span>}
            </span>
            {a.type === 'SELECT' ? (
              <select className="input w-full" value={String(values[a.code] ?? '')} onChange={(e) => set(a.code, e.target.value || null)}>
                <option value="">-- Chọn --</option>
                {a.options.map((o) => (
                  <option key={o} value={o}>{o}</option>
                ))}
              </select>
            ) : a.type === 'BOOLEAN' ? (
              <select
                className="input w-full"
                value={values[a.code] === true ? 'true' : values[a.code] === false ? 'false' : ''}
                onChange={(e) => set(a.code, e.target.value === '' ? null : e.target.value === 'true')}
              >
                <option value="">-- Chọn --</option>
                <option value="true">Có</option>
                <option value="false">Không</option>
              </select>
            ) : (
              <input
                className="input w-full"
                inputMode={a.type === 'NUMBER' ? 'decimal' : undefined}
                value={String(values[a.code] ?? '')}
                maxLength={200}
                onChange={(e) => set(a.code, e.target.value)}
              />
            )}
          </label>
        ))}
      </div>
      <Button variant="soft" loading={save.isPending} onClick={() => save.mutate()}>
        Lưu thuộc tính
      </Button>
    </div>
  );
}
