import { CampaignEventPage } from '@/features/events/components/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `freeship`). */
export function FreeshipPage() {
  return (
    <CampaignEventPage
      slug="freeship"
      title="Miễn Phí Ship"
      subtitle="Sản phẩm từ các shop tham gia chương trình vận chuyển ưu đãi."
      gradient="from-teal-500 to-emerald-600"
    />
  );
}
