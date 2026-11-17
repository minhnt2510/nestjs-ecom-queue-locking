import { useQuery } from '@tanstack/react-query';
import axios from 'axios';

export type AdminDashboardPeriod = 7 | 14 | 30;

export interface AdminDashboardData {
  period: { days: number; startDate: string; endDate: string };
  kpis: {
    users: { total: number; active: number; blocked: number; sellers: number };
    catalog: { total: number; public: number; pendingModeration: number };
    orders: {
      total: number; pendingConfirmation: number; pendingPickup: number;
      pendingDelivery: number; delivered: number; cancelled: number; returned: number;
    };
    revenue: { delivered: number; pending: number };
  };
  queue: {
    pendingConfirmation: number; pendingPickup: number; pendingModeration: number;
    pendingWithdrawals: number; newSellers: number; lowStock: number;
  };
  series: Array<{ date: string; revenue: number; ordersCreated: number; deliveredOrders: number }>;
  recentOrders: Array<{ id: number; status: string; paymentMethod: string; createdAt: string; customerName: string; itemCount: number; total: number }>;
  topProducts: Array<{ productId: number | null; name: string; sales: number; revenue: number }>;
  newSellers: Array<{ id: number; name: string; email: string; shopName: string | null; createdAt: string }>;
  lowStockItems: Array<{ productId: number; productName: string; skuValue: string; stock: number }>;
}

export function useAdminDashboard(days: AdminDashboardPeriod) {
  return useQuery({
    queryKey: ['GET', '/manage/admin/dashboard', days],
    queryFn: async () => (await axios.get<AdminDashboardData>('/manage/admin/dashboard', { params: { days } })).data,
  });
}
