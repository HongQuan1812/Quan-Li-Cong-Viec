-- Tag công việc (docs 04, mục Tag công việc): Nhóm công việc đổi thành tag, mỗi việc gắn được nhiều tag.
-- WorkGroup → Tag (loại task, giữ id), Task.workGroupId và TaskMyWorkGroup → TaskTag, rồi bỏ bảng, cột cũ.

-- CreateEnum
CREATE TYPE "TagKind" AS ENUM ('task');

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "kind" "TagKind" NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskTag" (
    "taskId" INTEGER NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "TaskTag_pkey" PRIMARY KEY ("taskId","tagId")
);

-- Chép dữ liệu: nhóm công việc → tag công việc; nhóm công việc của việc và nhóm công việc của tôi → tag gắn cho việc
INSERT INTO "Tag" ("id", "teamId", "kind", "name", "nameKey", "createdAt")
SELECT "id", "teamId", 'task', "name", "nameKey", "createdAt" FROM "WorkGroup";

INSERT INTO "TaskTag" ("taskId", "tagId")
SELECT "id", "workGroupId" FROM "Task" WHERE "workGroupId" IS NOT NULL;

INSERT INTO "TaskTag" ("taskId", "tagId")
SELECT "taskId", "workGroupId" FROM "TaskMyWorkGroup"
ON CONFLICT DO NOTHING;

-- DropForeignKey
ALTER TABLE "Task" DROP CONSTRAINT "Task_workGroupId_fkey";

-- DropForeignKey
ALTER TABLE "TaskMyWorkGroup" DROP CONSTRAINT "TaskMyWorkGroup_taskId_fkey";

-- DropForeignKey
ALTER TABLE "TaskMyWorkGroup" DROP CONSTRAINT "TaskMyWorkGroup_userId_fkey";

-- DropForeignKey
ALTER TABLE "TaskMyWorkGroup" DROP CONSTRAINT "TaskMyWorkGroup_workGroupId_fkey";

-- DropForeignKey
ALTER TABLE "WorkGroup" DROP CONSTRAINT "WorkGroup_teamId_fkey";

-- DropIndex
DROP INDEX "Task_workGroupId_idx";

-- AlterTable
ALTER TABLE "Task" DROP COLUMN "workGroupId";

-- DropTable
DROP TABLE "TaskMyWorkGroup";

-- DropTable
DROP TABLE "WorkGroup";

-- CreateIndex
CREATE UNIQUE INDEX "Tag_teamId_kind_nameKey_key" ON "Tag"("teamId", "kind", "nameKey");

-- CreateIndex
CREATE INDEX "TaskTag_tagId_idx" ON "TaskTag"("tagId");

-- AddForeignKey
ALTER TABLE "Tag" ADD CONSTRAINT "Tag_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskTag" ADD CONSTRAINT "TaskTag_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskTag" ADD CONSTRAINT "TaskTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
