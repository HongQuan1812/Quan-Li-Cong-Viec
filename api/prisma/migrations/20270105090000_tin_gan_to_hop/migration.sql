-- Gắn tổ hợp vào tin (docs 11, mục Gắn việc, nguồn, tổ hợp): PostSourceGroup

-- CreateTable
CREATE TABLE "PostSourceGroup" (
    "postId" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "PostSourceGroup_pkey" PRIMARY KEY ("postId","groupId")
);

-- CreateIndex
CREATE INDEX "PostSourceGroup_groupId_idx" ON "PostSourceGroup"("groupId");

-- AddForeignKey
ALTER TABLE "PostSourceGroup" ADD CONSTRAINT "PostSourceGroup_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostSourceGroup" ADD CONSTRAINT "PostSourceGroup_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "SourceGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
