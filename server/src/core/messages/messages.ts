import { Injectable } from '@nestjs/common';

/**
 * Thông báo trả về cho client (tiếng Việt).
 * Đa ngôn ngữ do FE lo (react-i18next), BE không dịch.
 */
export const MESSAGES = {
  emailExists: 'Email đã tồn tại',
  invalidCredentials: 'Email hoặc mật khẩu không đúng',
  accountBlocked:
    'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên',
  userNotFound: 'Không tìm thấy người dùng',
  invalidRefreshToken: 'Refresh token không hợp lệ hoặc đã hết hạn',
  otpSent: 'OTP đã được gửi',
  googleNotConfigured:
    'Google OAuth chưa được cấu hình (GOOGLE_CLIENT_ID/SECRET)',
  missingToken: 'Thiếu access token',
  invalidToken: 'Access token không hợp lệ hoặc đã hết hạn',
  logoutSuccess: 'Đăng xuất thành công',
  invalidOtp: 'OTP không hợp lệ hoặc đã hết hạn',
  resetPasswordSuccess: 'Mật khẩu đã được đặt lại',
  passwordChanged: 'Đã đổi mật khẩu thành công',
  alreadySeller: 'Bạn đã là người bán',
  sellerUpgraded:
    'Chúc mừng! Bạn đã trở thành người bán. Hãy thêm sản phẩm đầu tiên',
  deleteSuccess: 'Xóa thành công',
  permissionDenied: 'Bạn không có quyền thực hiện hành động này',
  cannotDeleteSelf: 'Không thể xóa chính mình',
  cannotBlockSelf: 'Không thể tự khóa tài khoản của mình',
  invalidFileType: 'Loại file không hợp lệ',
  fileRequired: 'File không được tải lên',
  brandNotFound: 'Không tìm thấy thương hiệu',
  categoryNotFound: 'Không tìm thấy danh mục',
  categoryParentNotFound: 'Danh mục cha không tồn tại',
  productNotFound: 'Không tìm thấy sản phẩm',
  skuNotFound: 'Không tìm thấy SKU',
  cartItemNotFound: 'Không tìm thấy sản phẩm trong giỏ hàng',
  insufficientStock: 'Số lượng vượt quá tồn kho',
  cartEmpty: 'Giỏ hàng trống',
  orderNotFound: 'Không tìm thấy đơn hàng',
  cannotCancelOrder: 'Đơn hàng không thể hủy ở trạng thái hiện tại',
  invalidOrderStatus: 'Trạng thái đơn hàng không hợp lệ',
  invalidOrderTransition: 'Không thể chuyển đơn hàng sang trạng thái này',
  orderAlreadyReviewed: 'Bạn đã đánh giá sản phẩm này rồi',
  reviewRequiresDelivery: 'Chỉ có thể đánh giá sản phẩm sau khi đã nhận hàng',
  reviewNotFound: 'Không tìm thấy đánh giá',
  reviewDeleted: 'Đã xóa đánh giá',
  wishlistRemoved: 'Đã xóa khỏi danh sách yêu thích',
  fileTooLarge: 'File quá lớn',
  promotionNotFound: 'Không tìm thấy khuyến mãi',
  conversationNotFound: 'Không tìm thấy hội thoại',
  messageEmpty: 'Tin nhắn không được để trống',
  voucherNotFound: 'Không tìm thấy mã giảm giá',
  voucherNotYours: 'Mã giảm giá không thuộc shop của bạn',
  voucherExpired: 'Mã giảm giá không còn hiệu lực',
  sellerNotFound: 'Không tìm thấy người bán',
  productNotOfSeller: 'Sản phẩm không thuộc người bán này',
  notProductOwner: 'Bạn không phải chủ sản phẩm này',
  withdrawalNotFound: 'Không tìm thấy lệnh rút tiền',
  withdrawalAlreadyReviewed: 'Lệnh rút tiền đã được xử lý',
  shopNotFound: 'Không tìm thấy cài đặt shop',
  addressNotFound: 'Không tìm thấy địa chỉ',
  addressLimitReached: 'Số lượng địa chỉ đã đạt giới hạn tối đa',
  orderStatusChanged:
    'Đơn hàng vừa được thay đổi bởi thao tác khác. Vui lòng tải lại rồi thử lại',
  cartItemReservedForPayment:
    'Một số sản phẩm trong giỏ đang được giữ cho giao dịch VNPAY chưa hoàn tất. Hãy hoàn tất hoặc chờ giao dịch đó hết hạn',
  s3NotConfigured:
    'S3 chưa được cấu hình (AWS_REGION/AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY/AWS_BUCKET)',
} as const;

export type MessageKey = keyof typeof MESSAGES;

@Injectable()
export class MessageService {
  t(key: MessageKey): string {
    return MESSAGES[key];
  }
}
