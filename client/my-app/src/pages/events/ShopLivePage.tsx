import { CampaignEventPage } from '../../components/events/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `live`). */
export function ShopLivePage() {
  return (
    <CampaignEventPage
      slug="live"
      title="Shop Live"
      subtitle="Giá ưu đãi trong khung giờ phát trực tiếp của shop."
      gradient="from-red-500 to-pink-600"
    />
  );
}
