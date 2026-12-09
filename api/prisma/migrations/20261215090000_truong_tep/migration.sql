-- Trường kiểu Tệp (bước 6i): tệp của giá trị trong hồ sơ Tôi, câu tự điền cho nhóm trỏ tới FileObject; định dạng, dung lượng của trường Tệp của nhóm
ALTER TABLE "ProfileValue" DROP COLUMN "file",
ADD COLUMN "fileId" TEXT;

ALTER TABLE "MemberInfo" DROP COLUMN "ownFile",
ADD COLUMN "ownFileId" TEXT;

ALTER TABLE "TeamInfoField" ADD COLUMN "accept" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN "maxMb" INTEGER NOT NULL DEFAULT 10;

ALTER TABLE "FileObject" ADD COLUMN "uploadedById" TEXT;

-- Trường Tệp đã có (trước đây chưa chọn được) dùng định dạng mặc định PDF, ảnh
UPDATE "TeamInfoField" SET "accept" = ARRAY['pdf', 'image'] WHERE "kind" = 'file';

CREATE UNIQUE INDEX "ProfileValue_fileId_key" ON "ProfileValue"("fileId");
CREATE UNIQUE INDEX "MemberInfo_ownFileId_key" ON "MemberInfo"("ownFileId");

ALTER TABLE "ProfileValue" ADD CONSTRAINT "ProfileValue_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MemberInfo" ADD CONSTRAINT "MemberInfo_ownFileId_fkey" FOREIGN KEY ("ownFileId") REFERENCES "FileObject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
