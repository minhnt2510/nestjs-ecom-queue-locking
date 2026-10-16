import { CampaignEventPage } from '../../components/events/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `international`). */
export function InternationalPage() {
  return (
    <CampaignEventPage
      slug="international"
      title="Hàng Quốc Tế"
      subtitle="Hàng chính hãng nhập khẩu với giá chương trình."
      gradient="from-indigo-500 to-blue-600"
    />
  );
}
