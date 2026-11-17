import {
  approvalIssues,
  discountPercent,
  registrationIssues,
  statusAt,
  validateSchedule,
  type CampaignRules,
} from './campaign.core.js';

const d = (h: number) => new Date(Date.UTC(2026, 10, 1, 0) + h * 3_600_000);
const campaign: CampaignRules = {
  status: 'UPCOMING',
  registerStartAt: d(0),
  registerEndAt: d(24),
  startAt: d(48),
  endAt: d(72),
  minDiscountPercent: 10,
  maxPrice: null,
  categoryIds: [],
  maxSkusPerShop: 2,
  maxQuotaPerSku: 50,
};
const slot = { startAt: d(48), endAt: d(60) };
const sku = { price: 100_000, stock: 20, categoryIds: [5], sellable: true };

describe('statusAt', () => {
  it('chạy theo giờ, DRAFT/CANCELLED giữ nguyên', () => {
    expect(statusAt(campaign, d(10))).toBe('UPCOMING');
    expect(statusAt(campaign, d(48))).toBe('RUNNING');
    expect(statusAt(campaign, d(73))).toBe('ENDED');
    expect(statusAt({ ...campaign, status: 'DRAFT' }, d(50))).toBe('DRAFT');
    expect(statusAt({ ...campaign, status: 'CANCELLED' }, d(50))).toBe(
      'CANCELLED',
    );
  });
});

describe('validateSchedule', () => {
  it('hợp lệ và các lỗi thời gian', () => {
    expect(
      validateSchedule(campaign, [slot, { startAt: d(60), endAt: d(72) }]),
    ).toEqual([]);
    expect(
      validateSchedule({ ...campaign, registerEndAt: d(50) }, []),
    ).toContain('Đăng ký phải đóng trước khi chiến dịch bắt đầu.');
    expect(
      validateSchedule(campaign, [{ startAt: d(40), endAt: d(50) }])[0],
    ).toContain('ngoài thời gian');
    expect(
      validateSchedule(campaign, [slot, { startAt: d(55), endAt: d(65) }]),
    ).toContain('Các khung giờ không được chồng nhau.');
  });
});

describe('registrationIssues', () => {
  const ok = {
    campaign,
    slot,
    sku,
    input: { campaignPrice: 80_000, quota: 10 },
    activeSkuCount: 0,
    now: d(5),
  };
  it('đủ điều kiện', () => {
    expect(registrationIssues(ok)).toEqual([]);
  });
  it('giá, mức giảm, trần giá', () => {
    expect(
      registrationIssues({
        ...ok,
        input: { campaignPrice: 100_000, quota: 1 },
      })[0],
    ).toContain('thấp hơn giá bán');
    expect(
      registrationIssues({
        ...ok,
        input: { campaignPrice: 95_000, quota: 1 },
      })[0],
    ).toContain('ít nhất 10%');
    expect(
      registrationIssues({
        ...ok,
        campaign: { ...campaign, maxPrice: 1_000 },
      })[0],
    ).toContain('tối đa 1.000đ');
    expect(discountPercent(100_000, 89_999)).toBe(10);
  });
  it('suất, tồn, giới hạn SKU, danh mục, thời gian', () => {
    expect(
      registrationIssues({
        ...ok,
        input: { campaignPrice: 80_000, quota: 30 },
      }),
    ).toEqual(['Số suất (30) vượt tồn kho (20).']);
    expect(registrationIssues({ ...ok, activeSkuCount: 2 })).toEqual([
      'Mỗi shop đăng ký tối đa 2 SKU.',
    ]);
    expect(
      registrationIssues({
        ...ok,
        campaign: { ...campaign, categoryIds: [9] },
      }),
    ).toEqual(['Sản phẩm không thuộc danh mục của chiến dịch.']);
    expect(registrationIssues({ ...ok, now: d(30) })).toEqual([
      'Đã hết hạn đăng ký.',
    ]);
    expect(
      registrationIssues({ ...ok, campaign: { ...campaign, status: 'DRAFT' } }),
    ).toEqual(['Chiến dịch không nhận đăng ký.']);
  });
});

describe('approvalIssues', () => {
  it('giá/tồn đổi sau khi đăng ký', () => {
    const base = {
      campaignStatus: 'UPCOMING' as const,
      slot,
      sku,
      input: { campaignPrice: 80_000, quota: 10 },
      now: d(30),
    };
    expect(approvalIssues(base)).toEqual([]);
    expect(approvalIssues({ ...base, sku: { ...sku, price: 70_000 } })).toEqual(
      ['Giá chiến dịch không còn thấp hơn giá bán hiện tại.'],
    );
    expect(approvalIssues({ ...base, sku: { ...sku, stock: 5 } })).toEqual([
      'Tồn kho hiện còn 5, không đủ 10 suất.',
    ]);
    expect(approvalIssues({ ...base, now: d(61) })).toEqual([
      'Khung giờ đã kết thúc.',
    ]);
  });
});
