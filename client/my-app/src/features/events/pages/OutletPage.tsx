import { CampaignEventPage } from '@/features/events/components/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `outlet`). */
export function OutletPage() {
  return (
    <CampaignEventPage
      slug="outlet"
      title="Hàng Outlet"
      subtitle="Xả kho giá tốt từ các shop trên sàn."
      gradient="from-slate-600 to-gray-800"
    />
  );
}
