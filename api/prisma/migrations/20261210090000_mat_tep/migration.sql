-- Lúc máy chủ thấy không còn tệp trên ổ đĩa (Mất tệp), để lọc cột Tệp gốc ở máy chủ
ALTER TABLE "FileObject" ADD COLUMN "missingAt" TIMESTAMPTZ(3);
