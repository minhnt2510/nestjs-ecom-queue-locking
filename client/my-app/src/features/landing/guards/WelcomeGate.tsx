import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/features/auth/context/AuthContext';
import { hasSeenWelcome } from '@/features/landing/utils/welcome';

/** Khách chưa đăng nhập, lần đầu mở trang chủ → chuyển sang trang giới thiệu. */
export function WelcomeGate({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  if (status === 'guest' && !hasSeenWelcome()) {
    return <Navigate to="/welcome" replace />;
  }
  return <>{children}</>;
}
