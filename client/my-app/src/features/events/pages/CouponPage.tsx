import { CampaignEventPage } from '@/features/events/components/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `coupon`). */
export function CouponPage() {
  return (
    <CampaignEventPage
      slug="coupon"
      title="Mã Giảm Giá"
      subtitle="Săn mã giảm giá từ các shop tham gia chương trình của sàn."
      gradient="from-pink-500 to-rose-500"
    />
  );
}
