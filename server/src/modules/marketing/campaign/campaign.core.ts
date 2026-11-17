/**
 * Luật chiến dịch sàn (GĐ6). Hàm thuần để unit test; CampaignService nạp dữ liệu rồi gọi các hàm này.
 */

export type CampaignStatus =
  'DRAFT' | 'UPCOMING' | 'RUNNING' | 'ENDED' | 'CANCELLED';

export interface CampaignRules {
  status: CampaignStatus;
  registerStartAt: Date;
  registerEndAt: Date;
  startAt: Date;
  endAt: Date;
  minDiscountPercent: number;
  maxPrice: number | null;
  categoryIds: number[];
  maxSkusPerShop: number;
  maxQuotaPerSku: number;
}

export interface SlotRef {
  startAt: Date;
  endAt: Date;
}

export interface SkuFacts {
  price: number;
  stock: number;
  categoryIds: number[];
  /** sản phẩm đang bán trên sàn: đã duyệt, công khai, không nháp, chưa xóa */
  sellable: boolean;
}

export interface RegistrationInput {
  campaignPrice: number;
  quota: number;
}

/** Trạng thái theo giờ (job đổi DRAFT không bao giờ tự đổi; CANCELLED giữ nguyên). */
export function statusAt(
  c: Pick<CampaignRules, 'status' | 'startAt' | 'endAt'>,
  now: Date,
): CampaignStatus {
  if (c.status === 'DRAFT' || c.status === 'CANCELLED') return c.status;
  if (now.getTime() > c.endAt.getTime()) return 'ENDED';
  if (now.getTime() >= c.startAt.getTime()) return 'RUNNING';
  return 'UPCOMING';
}

/** Mức giảm so với giá SKU (%), làm tròn xuống. */
export function discountPercent(price: number, campaignPrice: number) {
  if (price <= 0) return 0;
  return Math.floor(((price - campaignPrice) / price) * 100);
}

/** Kiểm thời gian chiến dịch và khung giờ khi Admin tạo/sửa. Trả danh sách lỗi (rỗng = hợp lệ). */
export function validateSchedule(
  c: Pick<
    CampaignRules,
    'registerStartAt' | 'registerEndAt' | 'startAt' | 'endAt'
  >,
  slots: SlotRef[],
): string[] {
  const issues: string[] = [];
  const t = (d: Date) => d.getTime();
  if (t(c.registerStartAt) >= t(c.registerEndAt))
    issues.push('Hạn đăng ký phải sau ngày mở đăng ký.');
  if (t(c.registerEndAt) > t(c.startAt))
    issues.push('Đăng ký phải đóng trước khi chiến dịch bắt đầu.');
  if (t(c.startAt) >= t(c.endAt))
    issues.push('Thời gian kết thúc phải sau thời gian bắt đầu.');
  slots.forEach((s, i) => {
    if (t(s.startAt) >= t(s.endAt))
      issues.push(`Khung giờ ${i + 1}: giờ kết thúc phải sau giờ bắt đầu.`);
    if (t(s.startAt) < t(c.startAt) || t(s.endAt) > t(c.endAt))
      issues.push(`Khung giờ ${i + 1} nằm ngoài thời gian chiến dịch.`);
  });
  const sorted = [...slots].sort((a, b) => t(a.startAt) - t(b.startAt));
  for (let i = 1; i < sorted.length; i++) {
    if (t(sorted[i].startAt) < t(sorted[i - 1].endAt)) {
      issues.push('Các khung giờ không được chồng nhau.');
      break;
    }
  }
  return issues;
}

/**
 * Điều kiện shop đăng ký một SKU (GĐ6.3). `activeSkuCount` = số SKU khác của shop đang chờ duyệt/đã duyệt trong chiến dịch.
 */
export function registrationIssues(p: {
  campaign: CampaignRules;
  slot: SlotRef;
  sku: SkuFacts;
  input: RegistrationInput;
  activeSkuCount: number;
  now: Date;
}): string[] {
  const { campaign: c, slot, sku, input, now } = p;
  const issues: string[] = [];
  if (c.status !== 'UPCOMING' && c.status !== 'RUNNING')
    issues.push('Chiến dịch không nhận đăng ký.');
  else if (now < c.registerStartAt)
    issues.push('Chưa đến thời gian mở đăng ký.');
  else if (now > c.registerEndAt) issues.push('Đã hết hạn đăng ký.');
  if (now >= slot.startAt) issues.push('Khung giờ này đã bắt đầu.');
  if (!sku.sellable) issues.push('Sản phẩm chưa được duyệt hoặc đang ẩn.');
  if (
    c.categoryIds.length &&
    !sku.categoryIds.some((id) => c.categoryIds.includes(id))
  ) {
    issues.push('Sản phẩm không thuộc danh mục của chiến dịch.');
  }
  if (!Number.isInteger(input.campaignPrice) || input.campaignPrice <= 0)
    issues.push('Giá chiến dịch phải là số nguyên dương.');
  else {
    if (input.campaignPrice >= sku.price)
      issues.push(
        `Giá chiến dịch phải thấp hơn giá bán ${sku.price.toLocaleString('vi-VN')}đ.`,
      );
    else if (
      c.minDiscountPercent > 0 &&
      discountPercent(sku.price, input.campaignPrice) < c.minDiscountPercent
    ) {
      issues.push(
        `Chiến dịch yêu cầu giảm ít nhất ${c.minDiscountPercent}% so với giá bán.`,
      );
    }
    if (c.maxPrice != null && input.campaignPrice > c.maxPrice)
      issues.push(
        `Giá chiến dịch tối đa ${c.maxPrice.toLocaleString('vi-VN')}đ.`,
      );
  }
  if (!Number.isInteger(input.quota) || input.quota < 1)
    issues.push('Số suất phải từ 1 trở lên.');
  else {
    if (input.quota > c.maxQuotaPerSku)
      issues.push(`Mỗi SKU tối đa ${c.maxQuotaPerSku} suất.`);
    if (input.quota > sku.stock)
      issues.push(`Số suất (${input.quota}) vượt tồn kho (${sku.stock}).`);
  }
  if (p.activeSkuCount >= c.maxSkusPerShop)
    issues.push(`Mỗi shop đăng ký tối đa ${c.maxSkusPerShop} SKU.`);
  return issues;
}

/** Kiểm lại lúc Admin duyệt: giá/tồn có thể đã đổi từ lúc đăng ký. */
export function approvalIssues(p: {
  campaignStatus: CampaignStatus;
  slot: SlotRef;
  sku: SkuFacts;
  input: RegistrationInput;
  now: Date;
}): string[] {
  const issues: string[] = [];
  if (
    p.campaignStatus === 'CANCELLED' ||
    p.campaignStatus === 'ENDED' ||
    p.campaignStatus === 'DRAFT'
  )
    issues.push('Chiến dịch không còn nhận duyệt.');
  if (p.now > p.slot.endAt) issues.push('Khung giờ đã kết thúc.');
  if (!p.sku.sellable) issues.push('Sản phẩm không còn được bán.');
  if (p.input.campaignPrice >= p.sku.price)
    issues.push('Giá chiến dịch không còn thấp hơn giá bán hiện tại.');
  if (p.input.quota > p.sku.stock)
    issues.push(
      `Tồn kho hiện còn ${p.sku.stock}, không đủ ${p.input.quota} suất.`,
    );
  return issues;
}
