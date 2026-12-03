import { useState } from 'react';
import { toast } from 'sonner';
import { authControllerGetGoogleAuthUrl } from '@/api/hooks';
import { errorMessage } from '@/features/auth/context/AuthContext';
import { tr } from '@/lib/i18n';

/** Nút đăng nhập Google — lấy authorize-url từ BE rồi redirect qua Google. */
export function GoogleButton() {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const res = await authControllerGetGoogleAuthUrl();
      const url = (res.data as unknown as { url?: string }).url;
      if (url) {
        window.location.assign(url);
      } else {
        toast.error('Không lấy được liên kết đăng nhập Google');
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading}
      className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-md border border-line-strong bg-white text-sm font-semibold text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-60"
    >
      <GoogleMark aria-hidden />
      {loading ? tr('auth.dang_ket_noi') : tr('auth.dang_nhap_bang_google')}
    </button>
  );
}

function GoogleMark(props: { 'aria-hidden'?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" {...props}>
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.91 11.91 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}
