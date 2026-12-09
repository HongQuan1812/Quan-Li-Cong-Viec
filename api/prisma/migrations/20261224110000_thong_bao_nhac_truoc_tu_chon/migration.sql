-- Nhắc trước tự chọn (10d): các lần nhắc tính bằng phút trước hạn thay cho mức cố định; Hạn đăng kí sắp đóng cũng nhắc theo Nhắc trước
-- AlterTable
ALTER TABLE "NotifySetting" ALTER COLUMN "remind" TYPE INTEGER[] USING (
  CASE "remind"
    WHEN '15m' THEN ARRAY[15]
    WHEN '1h' THEN ARRAY[60]
    WHEN '1d' THEN ARRAY[1440]
    WHEN '3d' THEN ARRAY[4320]
    ELSE ARRAY[1440, 60]
  END
);

-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "signupCloseCheckedAt" TIMESTAMPTZ(3);
