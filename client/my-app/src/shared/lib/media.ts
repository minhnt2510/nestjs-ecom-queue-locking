import axios from 'axios';

/** Đường dẫn file tải lên máy chủ (`/uploads/...`) → URL đầy đủ theo địa chỉ API; URL S3 giữ nguyên. */
export function mediaSrc(url: string): string {
  if (/^https?:\/\//.test(url)) return url;
  const base = String(axios.defaults.baseURL ?? '').replace(/\/+$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function isVideo(url: string): boolean {
  return /\.(mp4|webm|mov)(\?|#|$)/i.test(url);
}

/** Tải ảnh/video bằng chứng (trả hàng, khiếu nại) lên máy chủ */
export async function uploadEvidence(files: File[]): Promise<Array<{ url: string; kind: 'image' | 'video' }>> {
  const form = new FormData();
  files.forEach((f) => form.append('files', f));
  const { data } = await axios.post<{ files: Array<{ url: string; kind: 'image' | 'video' }> }>('/media/evidence', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.files;
}
