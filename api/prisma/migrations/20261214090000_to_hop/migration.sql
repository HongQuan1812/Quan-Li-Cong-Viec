-- Tổ hợp nguồn (6g1): tổ hợp, nguồn trong tổ hợp, tệp riêng, chia sẻ; việc thuộc tổ hợp
-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "groupId" TEXT,
ADD COLUMN     "groupLinkedAt" TIMESTAMPTZ(3),
ADD COLUMN     "groupLinkedById" TEXT;

-- CreateTable
CREATE TABLE "SourceGroup" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" JSONB NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SourceGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SourceGroupItem" (
    "groupId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "addedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "addedById" TEXT,

    CONSTRAINT "SourceGroupItem_pkey" PRIMARY KEY ("groupId","sourceId")
);

-- CreateTable
CREATE TABLE "SourceGroupFile" (
    "fileId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "addedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "addedById" TEXT,

    CONSTRAINT "SourceGroupFile_pkey" PRIMARY KEY ("fileId")
);

-- CreateTable
CREATE TABLE "SourceGroupShare" (
    "groupId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "SourceGroupShare_pkey" PRIMARY KEY ("groupId","teamId")
);

-- CreateIndex
CREATE INDEX "SourceGroup_teamId_idx" ON "SourceGroup"("teamId");

-- CreateIndex
CREATE INDEX "SourceGroupItem_sourceId_idx" ON "SourceGroupItem"("sourceId");

-- CreateIndex
CREATE INDEX "SourceGroupFile_groupId_idx" ON "SourceGroupFile"("groupId");

-- CreateIndex
CREATE INDEX "SourceGroupShare_teamId_idx" ON "SourceGroupShare"("teamId");

-- CreateIndex
CREATE INDEX "Task_groupId_idx" ON "Task"("groupId");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SourceGroup"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_groupLinkedById_fkey" FOREIGN KEY ("groupLinkedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroup" ADD CONSTRAINT "SourceGroup_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroup" ADD CONSTRAINT "SourceGroup_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupItem" ADD CONSTRAINT "SourceGroupItem_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SourceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupItem" ADD CONSTRAINT "SourceGroupItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupItem" ADD CONSTRAINT "SourceGroupItem_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupFile" ADD CONSTRAINT "SourceGroupFile_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "FileObject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupFile" ADD CONSTRAINT "SourceGroupFile_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SourceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupFile" ADD CONSTRAINT "SourceGroupFile_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupShare" ADD CONSTRAINT "SourceGroupShare_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SourceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupShare" ADD CONSTRAINT "SourceGroupShare_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

