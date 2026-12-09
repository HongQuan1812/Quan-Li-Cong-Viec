-- Nhắc trước theo từng người (10d): tin Đã quá hạn vẫn gửi ngay trong giờ yên lặng (chọn được); lần kiểm gần nhất của hạn chót đang xét
-- AlterTable
ALTER TABLE "NotifySetting" ADD COLUMN     "quietOverdue" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "dueSoonCheckedAt" TIMESTAMPTZ(3);
