-- Nhắc định kì (10d): hạn chót / hạn đăng kí đã nhắc của từng loại nhắc
-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "dueSoonRemindedFor" TIMESTAMPTZ(3),
ADD COLUMN     "overdueRemindedFor" TIMESTAMPTZ(3),
ADD COLUMN     "signupCloseRemindedFor" TIMESTAMPTZ(3);
