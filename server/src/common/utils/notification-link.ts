/** Vai trò người nhận thông báo (BUYER là người mua). */
export type NotificationRole = 'ADMIN' | 'SELLER' | 'BUYER';

/**
 * Trang đích của thông báo theo vai trò người nhận: cùng một đơn hàng, người mua mở
 * `/orders/:id`, shop mở `/seller/orders/:id`, admin mở trang quản lý đơn toàn sàn.
 * Tính lúc tạo thông báo và lưu vào Notification.link.
 */
export function notificationLink(
  type: string,
  referenceId: number | null | undefined,
  referenceType: string | null | undefined,
  role: NotificationRole,
): string {
  const ref = referenceType ?? '';
  const id = referenceId ?? null;

  if (role === 'ADMIN') {
    if (ref === 'SELLER_APPLICATION') return '/admin/shops';
    if (ref === 'RETURN' && id) return `/admin/returns/${id}`;
    if (ref === 'RETURN' || ref === 'RETURN_ITEM') return '/admin/returns';
    if (ref === 'WITHDRAWAL' || type === 'WALLET') return '/admin/withdrawals';
    if (ref === 'CAMPAIGN') return '/admin/campaigns';
    if (ref === 'PRODUCT') return '/admin/moderation';
    if (ref === 'ORDER' || type === 'ORDER') return '/admin/orders';
    return '/notifications';
  }

  if (role === 'SELLER') {
    if (ref === 'ORDER' && id) return `/seller/orders/${id}`;
    if (ref === 'RETURN' && id) return `/seller/returns?focus=${id}`;
    if (ref === 'RETURN' || ref === 'RETURN_ITEM') return '/seller/returns';
    if (ref === 'WITHDRAWAL' || type === 'WALLET') return '/seller/finance';
    if (ref === 'REVIEW' || type === 'REVIEW') return '/seller/reviews';
    if (ref === 'CAMPAIGN') return '/seller/campaigns';
    if (ref === 'PROMOTION' || type === 'PROMOTION')
      return '/seller/promotions';
    if (ref === 'LOW_STOCK' || ref === 'SKU') return '/seller/inventory';
    if (ref === 'PRODUCT')
      return id ? `/seller/products/${id}/edit` : '/seller/products';
    if (ref === 'USER' || type === 'FOLLOW') return '/seller/customers';
    if (ref === 'SELLER_POST') return '/feed';
    if (type === 'ORDER') return '/seller/orders';
    return '/notifications';
  }

  if (
    (ref === 'ORDER' || type === 'ORDER') &&
    id &&
    ref !== 'RETURN' &&
    ref !== 'PAYMENT_INTENT'
  )
    return `/orders/${id}`;
  if (ref === 'RETURN' && id) return `/returns/${id}`;
  if (ref === 'RETURN' || ref === 'RETURN_ITEM' || ref === 'PAYMENT_INTENT')
    return '/orders';
  if (ref === 'PRODUCT' && id) return `/products/${id}`;
  if (ref === 'SHOP' && id) return `/shop/${id}`;
  if (ref === 'SELLER_POST') return '/feed';
  return '/notifications';
}
