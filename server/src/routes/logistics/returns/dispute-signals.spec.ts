import {
  disputeSignals,
  maskContact,
  ruleSuggestion,
  viLabel,
  vnTime,
  type DisputeFacts,
} from './dispute-signals.js';

const base: DisputeFacts = {
  reason: 'DAMAGED',
  hasBuyerNote: true,
  evidenceCount: 2,
  shopReplied: true,
  shopLate: false,
  daysAfterDelivery: 2,
  buyer: { orders: 10, returns: 1, refunded: 0, rejected: 0 },
  shop: { returns: 5, rejected: 1 },
  messages: { fromBuyer: 2, fromShop: 1 },
};

describe('tín hiệu khiếu nại trả hàng', () => {
  it('hàng lỗi có minh chứng và shop quá hạn → nghiêng về người mua', () => {
    const s = disputeSignals({ ...base, shopLate: true, shopReplied: false });
    expect(s.map((x) => x.key)).toEqual(['evidence', 'shop-late']);
    expect(ruleSuggestion(s)).toBe('APPROVE_RETURN');
  });

  it('hàng lỗi không minh chứng, người mua hay trả hàng → nghiêng về shop', () => {
    const s = disputeSignals({
      ...base,
      evidenceCount: 0,
      buyer: { orders: 6, returns: 3, refunded: 1, rejected: 2 },
    });
    expect(s.map((x) => x.key)).toEqual([
      'no-evidence',
      'buyer-frequent',
      'buyer-rejected',
    ]);
    expect(ruleSuggestion(s)).toBe('REJECT');
  });

  it('tín hiệu hai phía cân bằng → chưa rõ', () => {
    expect(ruleSuggestion(disputeSignals(base))).toBe('UNCLEAR');
  });

  it('che số điện thoại và email', () => {
    expect(maskContact('gọi 0912 345 678 hoặc mail a.b@shop.vn')).toBe(
      'gọi [số điện thoại] hoặc mail [email]',
    );
    expect(maskContact('+84912345678')).toBe('[số điện thoại]');
  });

  it('chưa nhận được hàng: nhắc đối chiếu vận đơn, không đòi ảnh', () => {
    const keys = disputeSignals({
      ...base,
      reason: 'NOT_RECEIVED',
      evidenceCount: 0,
    }).map((x) => x.key);
    expect(keys).toContain('not-received');
    expect(keys).not.toContain('no-evidence');
  });
});

describe('dữ liệu hồ sơ gửi cho AI', () => {
  it('đổi thời điểm UTC sang giờ Việt Nam (không lệch ngày)', () => {
    expect(vnTime('2026-11-06T17:26:49.000Z')).toBe(
      '07/11/2026 00:26 (giờ VN)',
    );
    expect(vnTime(null)).toBeNull();
    expect(vnTime('không phải ngày')).toBeNull();
  });

  it('đổi mã nội bộ sang nhãn tiếng Việt, mã lạ giữ nguyên', () => {
    expect(viLabel('NOT_AS_DESCRIBED')).toBe('hàng không đúng mô tả');
    expect(viLabel('DISPUTED')).toBe('đang khiếu nại, chờ sàn phân xử');
    expect(viLabel('XYZ')).toBe('XYZ');
    expect(viLabel(null)).toBeNull();
  });
});
