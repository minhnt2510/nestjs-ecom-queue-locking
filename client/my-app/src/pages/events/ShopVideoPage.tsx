import { CampaignEventPage } from '../../components/events/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `video`). */
export function ShopVideoPage() {
  return (
    <CampaignEventPage
      slug="video"
      title="Shop Video"
      subtitle="Sản phẩm nổi bật từ video của các shop."
      gradient="from-purple-500 to-fuchsia-600"
    />
  );
}
