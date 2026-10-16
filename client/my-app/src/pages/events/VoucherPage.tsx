import { CampaignEventPage } from '../../components/events/CampaignEvent';

/** GĐ6.5: trang sự kiện đọc chiến dịch sàn đang chạy (slug `voucher`). */
export function VoucherPage() {
  return (
    <CampaignEventPage
      slug="voucher"
      title="Trung tâm Voucher"
      subtitle="Sản phẩm áp dụng voucher trong chương trình của sàn."
      gradient="from-orange-500 to-red-500"
    />
  );
}
