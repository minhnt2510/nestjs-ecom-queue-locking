import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import axios from 'axios';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { Button } from '@/components/ui/Button';
export type ImportPreview = {
  rows: Array<{ row: number; kind: 'UPDATE' | 'CREATE' | 'ERROR'; ok: boolean; label: string; errors: string[]; changes: string[] }>;
  valid: boolean;
  updates: number;
  creates: number;
  errors: number;
};

export const saveBlob = (data: Blob, name: string) => {
  const url = URL.createObjectURL(data);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

/** GĐ5.1–5.2: xuất catalog, nhập file Excel (kiểm từng dòng → tải file kết quả → xác nhận mới ghi). */
export /** GĐ5.1–5.2: xuất catalog, nhập file Excel (kiểm từng dòng → tải file kết quả → xác nhận mới ghi). */
function ExcelPanel() {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState<'' | 'export' | 'template' | 'preview' | 'report' | 'apply'>('');

  const download = async (kind: 'export' | 'template') => {
    setBusy(kind);
    try {
      const url = kind === 'export' ? '/seller/catalog/export.xlsx' : '/seller/catalog/import/template.xlsx';
      const res = await axios.get(url, { responseType: 'blob' });
      saveBlob(res.data, kind === 'export' ? `catalog-${new Date().toISOString().slice(0, 10)}.xlsx` : 'mau-nhap-catalog.xlsx');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };
  const form = () => {
    const f = new FormData();
    f.append('file', file!);
    return f;
  };
  const check = async () => {
    if (!file) return;
    setBusy('preview');
    try {
      const res = await axios.post<ImportPreview>('/seller/catalog/import/preview', form());
      setPreview(res.data);
    } catch (err) {
      setPreview(null);
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };
  const report = async () => {
    setBusy('report');
    try {
      const res = await axios.post('/seller/catalog/import/report', form(), { responseType: 'blob' });
      saveBlob(res.data, 'ket-qua-nhap-catalog.xlsx');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };
  const apply = async () => {
    setBusy('apply');
    try {
      const res = await axios.post<{ updated: number; created: number }>('/seller/catalog/import/apply', form());
      toast.success(`Đã cập nhật ${res.data.updated} SKU, tạo ${res.data.created} sản phẩm nháp`);
      setPreview(null);
      setFile(null);
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/skus'] });
      queryClient.invalidateQueries({ queryKey: ['/seller/catalog/products'] });
    } catch (err) {
      toast.error(errorMessage(err));
      void check();
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Download size={16} aria-hidden /> Xuất catalog
          </h2>
          <p className="mt-1 text-xs text-ink-soft">Mọi SKU còn bán: giá, tồn, ngưỡng, cân nặng, mã SKU. Sửa trong Excel rồi nhập lại ở bên cạnh.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button loading={busy === 'export'} onClick={() => download('export')}>Tải catalog (.xlsx)</Button>
            <Button variant="soft" loading={busy === 'template'} onClick={() => download('template')}>Tải file mẫu</Button>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5 shadow-xs">
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
            <Upload size={16} aria-hidden /> Nhập từ Excel
          </h2>
          <p className="mt-1 text-xs text-ink-soft">Dòng có ID SKU là sửa SKU; dòng trống ID SKU là sản phẩm mới (tạo dạng nháp). Hệ thống kiểm trước, bạn xác nhận mới ghi.</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:border-accent">
              <FileSpreadsheet size={14} aria-hidden />
              {file ? file.name : 'Chọn file .xlsx'}
              <input
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="hidden"
                onChange={(e) => {
                  setFile(e.target.files?.[0] ?? null);
                  setPreview(null);
                }}
              />
            </label>
            <Button disabled={!file} loading={busy === 'preview'} onClick={check}>Kiểm tra file</Button>
          </div>
        </div>
      </div>

      {preview && (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
          <div className="flex flex-wrap items-center gap-3 border-b border-line bg-stone-50/60 p-3.5 text-xs">
            <span className="font-semibold text-ink">
              {preview.updates} SKU thay đổi · {preview.creates} sản phẩm mới ·{' '}
              <span className={preview.errors ? 'text-rose-700' : 'text-emerald-700'}>{preview.errors} dòng lỗi</span>
            </span>
            <Button variant="soft" loading={busy === 'report'} onClick={report}>Tải file kết quả</Button>
            <Button className="ml-auto" disabled={!preview.valid} loading={busy === 'apply'} onClick={apply}>
              Ghi vào catalog
            </Button>
          </div>
          {!preview.valid && <p className="border-b border-line bg-rose-50 px-4 py-2 text-xs text-rose-700">Còn dòng lỗi nên chưa ghi được. Sửa file (xem file kết quả) rồi chọn lại.</p>}
          <div className="max-h-[28rem] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-line bg-stone-50 text-[11px] font-semibold uppercase tracking-wider text-ink-soft/80">
                <tr>
                  <th className="w-16 px-3 py-2">Dòng</th>
                  <th className="w-24 px-3 py-2">Loại</th>
                  <th className="px-3 py-2">Nội dung</th>
                  <th className="px-3 py-2">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/70">
                {preview.rows.map((r) => (
                  <tr key={r.row} className={r.ok ? '' : 'bg-rose-50/60'}>
                    <td className="px-3 py-2 font-mono">{r.row}</td>
                    <td className="px-3 py-2">{r.kind === 'CREATE' ? 'Tạo mới' : r.kind === 'UPDATE' ? 'Sửa SKU' : 'Lỗi'}</td>
                    <td className="px-3 py-2">{r.label || '—'}</td>
                    <td className="px-3 py-2">
                      {r.ok ? (r.changes.length ? r.changes.join('; ') : 'Không đổi') : <span className="font-semibold text-rose-700">{r.errors.join('; ')}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
