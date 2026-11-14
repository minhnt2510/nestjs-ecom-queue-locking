import { rejectedSellerLoginMessage } from './seller-application-login.js';

describe('rejectedSellerLoginMessage', () => {
  const tail = '. Vui lòng liên hệ sàn để bổ sung.';

  it('lý do đã có dấu chấm cuối: chỉ còn một dấu chấm', () => {
    const m = rejectedSellerLoginMessage('Số CCCD không hợp lệ.');
    expect(m).toBe(
      'Hồ sơ mở shop chưa được duyệt: Số CCCD không hợp lệ' + tail,
    );
    expect(m).not.toContain('..');
  });

  it('bỏ cả khoảng trắng, dấu ba chấm, chấm than ở cuối lý do', () => {
    expect(rejectedSellerLoginMessage('  Thiếu giấy phép kinh doanh!  ')).toBe(
      'Hồ sơ mở shop chưa được duyệt: Thiếu giấy phép kinh doanh' + tail,
    );
    expect(rejectedSellerLoginMessage('Ảnh mờ...')).toBe(
      'Hồ sơ mở shop chưa được duyệt: Ảnh mờ' + tail,
    );
  });

  it('giữ dấu câu ở giữa lý do', () => {
    expect(rejectedSellerLoginMessage('Sai tên, sai CCCD.')).toBe(
      'Hồ sơ mở shop chưa được duyệt: Sai tên, sai CCCD' + tail,
    );
  });

  it('không có lý do', () => {
    expect(rejectedSellerLoginMessage(null)).toBe(
      'Hồ sơ mở shop chưa được duyệt' + tail,
    );
    expect(rejectedSellerLoginMessage('  .  ')).toBe(
      'Hồ sơ mở shop chưa được duyệt' + tail,
    );
  });
});
