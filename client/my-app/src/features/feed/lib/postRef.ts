/**
 * GĐ7.6: người mua mở sản phẩm từ bài đăng (`?ref=post:<id>`) → nhớ trong phiên (7 ngày tối đa trong tab)
 * để khi thêm vào giỏ gửi kèm `refPostId`; server quy kết đơn về bài đăng.
 */
const KEY = 'postRef:';
const TTL = 7 * 86_400_000;

export function rememberPostRef(productId: number, ref: string | null) {
  const m = ref?.match(/^post:(\d+)$/);
  if (!m) return;
  try {
    sessionStorage.setItem(KEY + productId, JSON.stringify({ postId: Number(m[1]), at: Date.now() }));
  } catch {
    /* trình duyệt chặn lưu trữ: bỏ qua quy kết */
  }
}

export function postRefFor(productId: number): number | undefined {
  try {
    const raw = sessionStorage.getItem(KEY + productId);
    if (!raw) return undefined;
    const v = JSON.parse(raw) as { postId: number; at: number };
    return Date.now() - v.at < TTL ? v.postId : undefined;
  } catch {
    return undefined;
  }
}
