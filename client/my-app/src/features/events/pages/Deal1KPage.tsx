import { CampaignEventPage } from '@/features/events/components/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `deal-1k`). */
export function Deal1KPage() {
  return (
    <CampaignEventPage
      slug="deal-1k"
      title="Deal 1K"
      subtitle="Sản phẩm giá siêu hời trong khung giờ của sàn, số suất có hạn."
      gradient="bg-ink"
    />
  );
}
