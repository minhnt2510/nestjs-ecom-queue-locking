import { Navigate, useLocation } from 'react-router-dom';

/** Chuyển link cũ sang đường dẫn mới, giữ nguyên tham số tìm kiếm (?keyword=..., ?categoryId=...). */
export function RedirectKeepQuery({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}
