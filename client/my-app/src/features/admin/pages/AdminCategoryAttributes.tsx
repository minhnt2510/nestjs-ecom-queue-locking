import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { adminCategoryAttributeControllerList as listAttributes, adminCategoryAttributeControllerCreate as createAttribute, adminCategoryAttributeControllerUpdate as updateAttribute, adminCategoryAttributeControllerRemove as removeAttribute, type AdminCategoryAttributeControllerList200Item as Attribute, type AdminCategoryAttributeControllerCreateBody as CreateBody } from '../../../api/hooks';
import { errorMessage } from '../../auth/lib/AuthContext';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { SelectField } from '../../../shared/ui/SelectField';

const labels = { TEXT: 'Văn bản', NUMBER: 'Số', SELECT: 'Lựa chọn', BOOLEAN: 'Có / Không' };
export function AdminCategoryAttributes({ categoryId, name, onClose }: { categoryId: number; name: string; onClose: () => void }) {
  const query = useQuery({ queryKey: ['admin', 'category-attributes', categoryId], queryFn: async () => (await listAttributes(categoryId)).data });
  const [editing, setEditing] = useState<Attribute | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Attribute | null>(null);
  const remove = useMutation({
    mutationFn: (item: Attribute) => removeAttribute(categoryId, item.id, { expectedUpdatedAt: item.updatedAt }),
    onSuccess: () => { toast.success('Đã xóa thuộc tính'); setDeleting(null); void query.refetch(); },
    onError: (e) => { toast.error(errorMessage(e)); void query.refetch(); },
  });
  return <section className="mt-5 space-y-4 rounded-xl border border-line bg-white p-4 sm:p-6" aria-label={`Thuộc tính: ${name}`}>
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Thuộc tính: {name}</h2><p className="mt-1 text-sm text-ink-soft">Khai báo thông tin Seller cần nhập cho sản phẩm thuộc danh mục này.</p></div><div className="flex gap-2"><Button variant="ghost" onClick={onClose}>Đóng thuộc tính</Button><Button onClick={() => { setEditing('new'); setDeleting(null); }}>Thêm thuộc tính</Button></div></div>
    {query.isPending ? <p role="status">Đang tải thuộc tính…</p> : query.isError ? <div role="alert"><p>{errorMessage(query.error)}</p><Button variant="ghost" onClick={() => void query.refetch()}>Thử lại</Button></div> : query.data?.length === 0 ? <p className="py-6 text-center text-ink-soft">Chưa có thuộc tính. Thêm thuộc tính đầu tiên cho danh mục.</p> : <div className="overflow-x-auto"><table className="tbl min-w-[680px]"><thead><tr><th>Thuộc tính / mã</th><th>Kiểu</th><th>Giá trị / đơn vị</th><th>Thiết lập</th><th>Sản phẩm dùng</th><th>Thao tác</th></tr></thead><tbody>{query.data?.map((item) => <tr key={item.id}>
      <td><strong>{item.name}</strong><div className="text-xs text-ink-soft">{item.code}</div></td><td>{labels[item.type]}</td><td className="max-w-60 whitespace-normal break-words">{item.options?.join(', ') || item.unit || '—'}</td><td><div>{item.required ? 'Bắt buộc' : 'Không bắt buộc'}</div><div className="text-xs text-ink-soft">{item.filterable ? 'Có bộ lọc' : 'Ẩn bộ lọc'} · Thứ tự {item.sortOrder}</div></td><td>{item.usageCount}</td><td><div className="flex gap-1"><Button variant="ghost" onClick={() => { setEditing(item); setDeleting(null); }}>Sửa</Button><Button variant="ghost" disabled={item.usageCount > 0} title={item.usageCount > 0 ? 'Đang có giá trị sản phẩm, không thể xóa' : 'Xóa thuộc tính'} onClick={() => { setDeleting(item); setEditing(null); }}>Xóa</Button></div></td>
    </tr>)}</tbody></table></div>}
    {deleting && <div role="alert" className="rounded-lg border border-red-200 p-4"><p>Xóa thuộc tính “{deleting.name}”? Mã cũ vẫn được giữ, không dùng lại.</p><div className="mt-3 flex gap-2"><Button variant="ghost" disabled={remove.isPending} onClick={() => setDeleting(null)}>Hủy xóa</Button><Button loading={remove.isPending} onClick={() => remove.mutate(deleting)}>Xác nhận xóa</Button></div></div>}
    {editing && <AttributeForm key={editing === 'new' ? 'new' : editing.id + editing.updatedAt} categoryId={categoryId} item={editing === 'new' ? undefined : editing} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); void query.refetch(); }} />}
  </section>;
}

function AttributeForm({ categoryId, item, onCancel, onSaved }: { categoryId: number; item?: Attribute; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [code, setCode] = useState(item?.code ?? '');
  const [type, setType] = useState<CreateBody['type']>(item?.type ?? 'TEXT');
  const [options, setOptions] = useState(item?.options?.join('\n') ?? '');
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [required, setRequired] = useState(item?.required ?? false);
  const [filterable, setFilterable] = useState(item?.filterable ?? true);
  const [sortOrder, setSortOrder] = useState(String(item?.sortOrder ?? 0));
  const save = useMutation({
    mutationFn: async () => {
      const values = { name: name.trim(), options: type === 'SELECT' ? options.split('\n').map((s) => s.trim()).filter(Boolean) : [], unit: type === 'NUMBER' ? unit.trim() || null : null, required, filterable, sortOrder: Number(sortOrder) };
      if (item) return updateAttribute(categoryId, item.id, { ...values, expectedUpdatedAt: item.updatedAt });
      return createAttribute(categoryId, { ...values, code: code.trim(), type });
    },
    onSuccess: () => { toast.success(item ? 'Đã cập nhật thuộc tính' : 'Đã thêm thuộc tính'); onSaved(); },
  });
  return <form className="space-y-4 rounded-lg bg-paper-emit p-4" onSubmit={(e) => { e.preventDefault(); if (!save.isPending) save.mutate(); }}>
    <h3 className="font-semibold">{item ? `Sửa: ${item.name}` : 'Thuộc tính mới'}</h3><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="Tên thuộc tính" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
      <Field label="Mã (không dấu)" placeholder="chat_lieu" value={code} onChange={(e) => setCode(e.target.value)} disabled={!!item} required pattern="[a-z][a-z0-9_]{0,49}" />
      <SelectField label="Kiểu dữ liệu" value={type} disabled={!!item} onChange={(e) => setType(e.target.value as CreateBody['type'])}>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SelectField>
      {type === 'NUMBER' && <Field label="Đơn vị" placeholder="cm, kg…" maxLength={30} value={unit} onChange={(e) => setUnit(e.target.value)} />}
      <Field label="Thứ tự hiển thị" type="number" min={0} max={10000} step={1} required value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
    </div>{type === 'SELECT' && <label className="block text-sm font-medium">Lựa chọn (mỗi dòng một giá trị)<textarea className="input mt-2 min-h-28 w-full" required value={options} onChange={(e) => setOptions(e.target.value)} /></label>}
    <div className="flex flex-wrap gap-5 text-sm"><label className="flex items-center gap-2"><input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />Bắt buộc nhập</label><label className="flex items-center gap-2"><input type="checkbox" checked={filterable} onChange={(e) => setFilterable(e.target.checked)} />Hiển thị bộ lọc Buyer</label></div>
    <p className="text-xs text-ink-soft">Sau khi tạo, không đổi mã/kiểu và không xóa lựa chọn cũ để giữ đúng dữ liệu Seller. Có thể bổ sung lựa chọn.</p>
    {save.isError && <p role="alert" className="text-sm text-error">{errorMessage(save.error)}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={save.isPending} onClick={onCancel}>Hủy sửa</Button><Button type="submit" loading={save.isPending}>Lưu thuộc tính</Button></div>
  </form>;
}
