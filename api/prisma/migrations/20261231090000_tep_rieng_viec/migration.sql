-- Tệp riêng của việc (docs 06, mục Tệp riêng của việc): một tệp chỉ của việc, lúc, người thêm
ALTER TABLE "Task" ADD COLUMN "fileId" TEXT,
ADD COLUMN "fileAddedAt" TIMESTAMPTZ(3),
ADD COLUMN "fileAddedById" TEXT;

CREATE INDEX "Task_fileId_idx" ON "Task"("fileId");

ALTER TABLE "Task" ADD CONSTRAINT "Task_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Task" ADD CONSTRAINT "Task_fileAddedById_fkey" FOREIGN KEY ("fileAddedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
