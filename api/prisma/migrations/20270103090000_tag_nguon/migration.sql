-- Tag nguồn (docs 06, mục Tag nguồn): loại tag source, dùng chung cho nguồn và tổ hợp
ALTER TYPE "TagKind" ADD VALUE 'source';

-- CreateTable
CREATE TABLE "SourceTag" (
    "sourceId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "SourceTag_pkey" PRIMARY KEY ("sourceId","tagId")
);

-- CreateTable
CREATE TABLE "SourceGroupTag" (
    "groupId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "SourceGroupTag_pkey" PRIMARY KEY ("groupId","tagId")
);

-- CreateIndex
CREATE INDEX "SourceTag_tagId_idx" ON "SourceTag"("tagId");

-- CreateIndex
CREATE INDEX "SourceGroupTag_tagId_idx" ON "SourceGroupTag"("tagId");

-- AddForeignKey
ALTER TABLE "SourceTag" ADD CONSTRAINT "SourceTag_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceTag" ADD CONSTRAINT "SourceTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupTag" ADD CONSTRAINT "SourceGroupTag_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SourceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SourceGroupTag" ADD CONSTRAINT "SourceGroupTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;
