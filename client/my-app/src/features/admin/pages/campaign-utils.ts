import type {
  AdminCampaignControllerDetail200,
  AdminCampaignControllerCreateBody,
} from "../../../api/hooks";

export type Campaign = AdminCampaignControllerDetail200;
export type CampaignInput = AdminCampaignControllerCreateBody;
/** Giới hạn chung của chiến dịch (khớp CAMPAIGN_LIMITS phía server). */
export const CAMPAIGN_LIMITS = { maxSkusPerShop: 20, maxQuotaPerSku: 100 } as const;
export const campaignStatuses = {
  DRAFT: "Bản nháp",
  UPCOMING: "Sắp diễn ra",
  RUNNING: "Đang chạy",
  ENDED: "Đã kết thúc",
  CANCELLED: "Đã hủy",
};
export const registrationStatuses = {
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
  WITHDRAWN: "Đã rút",
  CANCELLED: "Đã hủy",
};
export const campaignSlugs: CampaignInput["slug"][] = [
  "flash-sale",
  "deal-1k",
  "outlet",
  "freeship",
  "voucher",
  "coupon",
  "bogo",
  "zero-fee",
  "topup",
  "video",
  "live",
  "international",
  "loyalty",
];
export const money = (value: number) => `${value.toLocaleString("vi-VN")}đ`;
export const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
// datetime-local is explicitly Vietnam time, independent of the browser's timezone.
export const localDate = (value: string) =>
  new Date(new Date(value).getTime() + 7 * 3600_000).toISOString().slice(0, 16);
export const isoDate = (value: string) =>
  new Date(`${value}:00+07:00`).toISOString();
