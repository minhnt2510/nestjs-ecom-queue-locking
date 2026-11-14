-- Trước đây "Đã duyệt" nghĩa là đã trừ ví và coi như đã chuyển tiền: chuyển các lệnh cũ sang Đã chi.
-- Tách migration riêng vì giá trị enum mới chỉ dùng được sau khi migration thêm enum đã commit.
UPDATE "WithdrawalRequest"
SET "status" = 'PAID', "paidAt" = COALESCE("reviewedAt", "updatedAt")
WHERE "status" = 'APPROVED';
