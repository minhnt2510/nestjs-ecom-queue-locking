import { Injectable } from '@nestjs/common';

const vi = {
  emailExists: 'Email đã tồn tại',
  invalidCredentials: 'Email hoặc mật khẩu không đúng',
  accountBlocked: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên',
  userNotFound: 'Không tìm thấy người dùng',
  invalidRefreshToken: 'Refresh token không hợp lệ hoặc đã hết hạn',
  roleNotFound: 'Không tìm thấy role',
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
  sellerUpgraded: 'Chúc mừng! Bạn đã trở thành người bán. Hãy thêm sản phẩm đầu tiên',
  totpRequired: 'Vui lòng nhập mã 2FA',
  totpInvalid: 'Mã 2FA không đúng',
  totpActivated: 'Bật 2FA thành công',
  totpDisabled: 'Tắt 2FA thành công',
  totpNotEnabled: '2FA chưa được bật',
  languageNotFound: 'Không tìm thấy ngôn ngữ',
  languageCodeExists: 'Mã ngôn ngữ đã tồn tại',
  deleteSuccess: 'Xóa thành công',
  roleNameExists: 'Tên role đã tồn tại',
  permissionNotFound: 'Không tìm thấy permission',
  assignSuccess: 'Gán permission thành công',
  permissionDenied: 'Bạn không có quyền thực hiện hành động này',
  cannotDeleteSelf: 'Không thể xóa chính mình',
  s3NotConfigured:
    'S3 chưa được cấu hình (AWS_REGION/AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY/AWS_BUCKET)',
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
  wishlistAdded: 'Đã thêm vào danh sách yêu thích',
  wishlistRemoved: 'Đã xóa khỏi danh sách yêu thích',
  fileTooLarge: 'File quá lớn',
  promotionNotFound: 'Không tìm thấy khuyến mãi',
  promotionExpired: 'Khuyến mãi không còn hiệu lực',
  promotionUsageExceeded: 'Mã giảm giá đã hết lượt sử dụng',
  promotionNotApplicable: 'Mã giảm giá không áp dụng cho đơn hàng này',
} as const;

const en: Record<keyof typeof vi, string> = {
  emailExists: 'Email already exists',
  invalidCredentials: 'Invalid credentials',
  accountBlocked: 'Your account has been blocked. Please contact the administrator',
  userNotFound: 'User not found',
  invalidRefreshToken: 'Invalid or expired refresh token',
  roleNotFound: 'Role not found',
  otpSent: 'OTP sent successfully',
  googleNotConfigured:
    'Google OAuth is not configured (GOOGLE_CLIENT_ID/SECRET)',
  missingToken: 'Missing access token',
  invalidToken: 'Invalid or expired access token',
  logoutSuccess: 'Logged out successfully',
  invalidOtp: 'Invalid or expired OTP',
  resetPasswordSuccess: 'Password reset successfully',
  passwordChanged: 'Password changed successfully',
  alreadySeller: 'You are already a seller',
  sellerUpgraded: 'Congratulations! You are now a seller. Add your first product',
  totpRequired: '2FA code required',
  totpInvalid: 'Invalid 2FA code',
  totpActivated: '2FA enabled successfully',
  totpDisabled: '2FA disabled successfully',
  totpNotEnabled: '2FA is not enabled',
  languageNotFound: 'Language not found',
  languageCodeExists: 'Language code already exists',
  deleteSuccess: 'Deleted successfully',
  roleNameExists: 'Role name already exists',
  permissionNotFound: 'Permission not found',
  assignSuccess: 'Permissions assigned successfully',
  permissionDenied: 'You do not have permission to perform this action',
  cannotDeleteSelf: 'You cannot delete yourself',
  s3NotConfigured:
    'S3 is not configured (AWS_REGION/AWS_ACCESS_KEY_ID/AWS_SECRET_ACCESS_KEY/AWS_BUCKET)',
  invalidFileType: 'Invalid file type',
  fileRequired: 'No file was uploaded',
  brandNotFound: 'Brand not found',
  categoryNotFound: 'Category not found',
  categoryParentNotFound: 'Parent category not found',
  productNotFound: 'Product not found',
  skuNotFound: 'SKU not found',
  cartItemNotFound: 'Cart item not found',
  insufficientStock: 'Quantity exceeds available stock',
  cartEmpty: 'Cart is empty',
  orderNotFound: 'Order not found',
  cannotCancelOrder: 'Order cannot be cancelled in its current status',
  invalidOrderStatus: 'Invalid order status',
  invalidOrderTransition: 'Cannot move order to this status',
  orderAlreadyReviewed: 'You have already reviewed this product',
  reviewRequiresDelivery: 'You can only review products after receiving them',
  reviewNotFound: 'Review not found',
  reviewDeleted: 'Review deleted',
  wishlistAdded: 'Added to wishlist',
  wishlistRemoved: 'Removed from wishlist',
  fileTooLarge: 'File too large',
  promotionNotFound: 'Promotion not found',
  promotionExpired: 'Promotion is no longer valid',
  promotionUsageExceeded: 'Voucher usage limit reached',
  promotionNotApplicable: 'Voucher is not applicable to this order',
};

export type MessageKey = keyof typeof vi;
export type Lang = 'vi' | 'en';

const messages: Record<Lang, Record<MessageKey, string>> = { vi, en };

@Injectable()
export class MessageService {
  private lang: Lang = 'vi';

  setLang(lang: Lang) {
    this.lang = lang;
  }

  t(key: MessageKey): string {
    return messages[this.lang][key];
  }
}
