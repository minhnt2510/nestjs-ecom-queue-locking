/**
 * Câu báo khi tài khoản có hồ sơ mở shop bị từ chối đăng nhập. Lý do do quản trị viên gõ nên có thể
 * đã kết thúc bằng dấu câu: bỏ dấu câu cuối của lý do để câu không có hai dấu chấm liền nhau.
 */
export function rejectedSellerLoginMessage(note?: string | null): string {
  const reason = (note ?? '').trim().replace(/[\s.。!?…]+$/u, '');
  return `Hồ sơ mở shop chưa được duyệt${reason ? `: ${reason}` : ''}. Vui lòng liên hệ sàn để bổ sung.`;
}
