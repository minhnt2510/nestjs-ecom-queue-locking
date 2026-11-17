import {
  isPlatformPaid,
  parseIntentId,
  sepayAuthOk,
  transferContentFor,
  vietQrImageUrl,
} from './vietqr.js';

describe('VietQR + SePay', () => {
  it('nội dung chuyển khoản và đọc lại mã giao dịch', () => {
    expect(transferContentFor(123)).toBe('VDR123');
    expect(parseIntentId('VDR123', null)).toBe(123);
    // Ngân hàng chèn thêm chữ, viết thường, có dấu cách
    expect(parseIntentId(null, 'MBVCB.123456.vdr 45.CT tu 0123 toi 0456')).toBe(
      45,
    );
    expect(parseIntentId(null, 'chuyen tien an trua')).toBeNull();
  });

  it('ảnh QR có số tiền và nội dung', () => {
    const url = vietQrImageUrl({
      bankBin: '970422',
      accountNo: '0123456789',
      accountName: 'HO GIA PHU',
      amount: 150000,
      content: 'VDR7',
    });
    expect(
      url.startsWith(
        'https://img.vietqr.io/image/970422-0123456789-compact2.png?',
      ),
    ).toBe(true);
    expect(url.includes('amount=150000')).toBe(true);
    expect(url.includes('addInfo=VDR7')).toBe(true);
  });

  it('xác thực webhook bằng API key', () => {
    expect(sepayAuthOk('Apikey abc123', 'abc123')).toBe(true);
    expect(sepayAuthOk('Apikey wrong', 'abc123')).toBe(false);
    expect(sepayAuthOk(undefined, 'abc123')).toBe(false);
    expect(sepayAuthOk('Apikey abc123', undefined)).toBe(false);
  });

  it('VNPAY và VietQR do sàn hoàn tiền, COD thì không', () => {
    expect(isPlatformPaid('VNPAY')).toBe(true);
    expect(isPlatformPaid('VIETQR')).toBe(true);
    expect(isPlatformPaid('COD')).toBe(false);
  });
});
