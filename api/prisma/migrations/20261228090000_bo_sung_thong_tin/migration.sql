-- Bổ sung thông tin (docs 10): tài khoản đã có coi như đã bổ sung; tài khoản tự tạo khi đăng nhập Google lần đầu, Admin tạo: false
ALTER TABLE "User" ADD COLUMN "completed" BOOLEAN NOT NULL DEFAULT true;
