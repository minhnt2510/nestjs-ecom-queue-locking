-- Thêm loại bút toán OPENING (số dư mở đầu của ví). Chỉ thêm giá trị enum, không đổi dữ liệu.
ALTER TYPE "WalletTransactionType" ADD VALUE IF NOT EXISTS 'OPENING';
