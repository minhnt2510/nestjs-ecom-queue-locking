-- Mã OTP đăng nhập qua email (giá trị enum đã có trong schema.prisma nhưng thiếu migration)
ALTER TYPE "VerificationCodeType" ADD VALUE IF NOT EXISTS 'LOGIN_OTP';
