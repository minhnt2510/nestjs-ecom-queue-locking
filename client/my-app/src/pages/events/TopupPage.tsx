import { CampaignEventPage } from '../../components/events/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `topup`). */
export function TopupPage() {
  return (
    <CampaignEventPage
      slug="topup"
      title="Nạp Thẻ & Dịch vụ"
      subtitle="Ưu đãi nạp thẻ và dịch vụ trong chương trình của sàn."
      gradient="from-cyan-500 to-sky-600"
    />
  );
}
