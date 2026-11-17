import { Injectable } from '@nestjs/common';

const vi = {
  emailExists: 'Email đã tồn tại',
  invalidCredentials: 'Email hoặc mật khẩu không đúng',
  accountBlocked:
    'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên',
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
  sellerUpgraded:
    'Chúc mừng! Bạn đã trở thành người bán. Hãy thêm sản phẩm đầu tiên',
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
  cannotBlockSelf: 'Không thể tự khóa tài khoản của mình',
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
  conversationNotFound: 'Không tìm thấy hội thoại',
  notConversationParticipant: 'Bạn không tham gia hội thoại này',
  messageEmpty: 'Tin nhắn không được để trống',
  voucherNotFound: 'Không tìm thấy mã giảm giá',
  voucherNotYours: 'Mã giảm giá không thuộc shop của bạn',
  voucherExpired: 'Mã giảm giá không còn hiệu lực',
  sellerNotFound: 'Không tìm thấy người bán',
  productNotOfSeller: 'Sản phẩm không thuộc người bán này',
  notProductOwner: 'Bạn không phải chủ sản phẩm này',
  replyEmpty: 'Phản hồi không được để trống',
  insufficientBalance: 'Số dư không đủ để rút tiền',
  invalidWithdrawalAmount: 'Số tiền rút không hợp lệ',
  withdrawalNotFound: 'Không tìm thấy lệnh rút tiền',
  withdrawalAlreadyReviewed: 'Lệnh rút tiền đã được xử lý',
  shopNotFound: 'Không tìm thấy cài đặt shop',
  onlyMainSellerCanManageSubAccounts:
    'Chỉ chủ shop mới có quyền quản lý tài khoản phụ',
  subAccountNotFound: 'Không tìm thấy tài khoản phụ',
  subAccountRoleInvalid:
    'Role không hợp lệ — tài khoản phụ phải dùng role SELLER',
  notificationNotFound: 'Không tìm thấy thông báo',
  addressNotFound: 'Không tìm thấy địa chỉ',
  addressLimitReached: 'Số lượng địa chỉ đã đạt giới hạn tối đa',
  orderStatusChanged:
    'Đơn hàng vừa được thay đổi bởi thao tác khác. Vui lòng tải lại rồi thử lại',
  cartItemReservedForPayment:
    'Một số sản phẩm trong giỏ đang được giữ cho giao dịch VNPAY chưa hoàn tất. Hãy hoàn tất hoặc chờ giao dịch đó hết hạn',
  withdrawalExceedsAvailable:
    'Số tiền rút vượt số dư khả dụng (đã trừ các yêu cầu rút đang chờ duyệt)',
} as const;

const en: Record<keyof typeof vi, string> = {
  emailExists: 'Email already exists',
  invalidCredentials: 'Invalid credentials',
  accountBlocked:
    'Your account has been blocked. Please contact the administrator',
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
  sellerUpgraded:
    'Congratulations! You are now a seller. Add your first product',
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
  cannotBlockSelf: 'You cannot block your own account',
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
  conversationNotFound: 'Conversation not found',
  notConversationParticipant: 'You are not a participant of this conversation',
  messageEmpty: 'Message cannot be empty',
  voucherNotFound: 'Voucher not found',
  voucherNotYours: 'Voucher does not belong to your shop',
  voucherExpired: 'Voucher is no longer valid',
  sellerNotFound: 'Seller not found',
  productNotOfSeller: 'Product does not belong to this seller',
  notProductOwner: 'You are not the owner of this product',
  replyEmpty: 'Reply cannot be empty',
  insufficientBalance: 'Insufficient balance to withdraw',
  invalidWithdrawalAmount: 'Invalid withdrawal amount',
  withdrawalNotFound: 'Withdrawal request not found',
  withdrawalAlreadyReviewed: 'Withdrawal request has already been reviewed',
  shopNotFound: 'Shop settings not found',
  onlyMainSellerCanManageSubAccounts:
    'Only the main shop owner can manage sub-accounts',
  subAccountNotFound: 'Sub-account not found',
  subAccountRoleInvalid: 'Invalid role — sub-account must use SELLER role',
  notificationNotFound: 'Notification not found',
  addressNotFound: 'Address not found',
  addressLimitReached: 'Maximum number of addresses reached',
  orderStatusChanged:
    'This order was just changed by another action. Please reload and try again',
  cartItemReservedForPayment:
    'Some cart items are reserved for an unfinished VNPAY payment. Complete or wait for that payment to expire',
  withdrawalExceedsAvailable:
    'Amount exceeds the available balance (pending withdrawal requests are already deducted)',
};

import { getCurrentLang } from '../language/language-context.js';

export type MessageKey = keyof typeof vi;
export type Lang = 'vi' | 'en';

const messages: Record<Lang, Record<MessageKey, string>> = { vi, en };

@Injectable()
export class MessageService {
  /** @deprecated Do not use this method. Language is now handled by LanguageContext per-request. */
  setLang(lang: Lang) {
    // No-op. Maintained for backward compatibility if called elsewhere.
  }

  t(key: MessageKey): string {
    return messages[getCurrentLang()][key];
  }
}
