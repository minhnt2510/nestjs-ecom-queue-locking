import { Prisma, OrderStatus } from '../../../generated/prisma/client.js';

export interface ManageOrderFilters {
  status?: OrderStatus;
  /** Mã đơn, tên hoặc số điện thoại người nhận, tên hoặc email người mua. */
  q?: string;
  from?: Date;
  to?: Date;
  /** Chỉ có tác dụng với admin (seller luôn bị giới hạn trong shop của mình). */
  shopId?: number;
  paymentMethod?: 'COD' | 'VNPAY' | 'VIETQR';
  page: number;
  limit: number;
}

export const orderInclude = {
  // productId của SKU để trang chi tiết đơn dẫn tới đúng trang sản phẩm (viết đánh giá)
  snapshots: { include: { sku: { select: { productId: true } } } },
  // GĐ3: vận đơn và hành trình (seller/buyer/admin cùng đọc)
  shipment: true,
  history: {
    orderBy: { createdAt: 'desc' },
  },
  createdBy: {
    select: {
      id: true,
      shopName: true,
      avatar: true,
      shopSetting: {
        select: {
          logo: true,
          vacationMode: true,
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

/** Luồng trạng thái hợp lệ — chuyển tiếp chỉ được đi theo mũi tên. */
export const STATUS_FLOW: Record<OrderStatus, OrderStatus[]> = {
  PENDING_CONFIRMATION: ['PENDING_PICKUP', 'CANCELLED'],
  PENDING_PICKUP: ['PENDING_DELIVERY', 'CANCELLED'],
  PENDING_DELIVERY: ['DELIVERED', 'RETURNED', 'DELIVERY_FAILED'],
  DELIVERED: ['RETURNED'],
  RETURNED: [],
  CANCELLED: [],
  // GĐ3: giao thất bại → giao lại, hoặc hàng hoàn về shop thì hủy đơn (hoàn kho).
  DELIVERY_FAILED: ['PENDING_DELIVERY', 'CANCELLED'],
};

export const isOrderStatus = (value: string): value is OrderStatus =>
  value in STATUS_FLOW;
