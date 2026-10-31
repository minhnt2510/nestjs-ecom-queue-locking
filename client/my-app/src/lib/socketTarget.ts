/**
 * Đích kết nối socket.io theo VITE_API_URL.
 * - Địa chỉ đầy đủ (http://localhost:3000, https://api.ten-mien): namespace nằm trên máy chủ API như cũ.
 * - Đường dẫn tương đối (/api — web và API chạy chung một tên miền sau reverse proxy): namespace nằm trên
 *   origin hiện tại, còn đường dẫn socket.io có thêm tiền tố để proxy chuyển về backend.
 */
const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export function socketTarget(namespace: string): [string, { path?: string }] {
  if (BASE.startsWith('/')) return [namespace, { path: `${BASE.replace(/\/+$/, '')}/socket.io` }];
  return [`${BASE}${namespace}`, {}];
}
