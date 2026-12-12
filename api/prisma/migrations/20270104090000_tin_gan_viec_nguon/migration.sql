-- Gắn việc, nguồn vào tin (docs 11, mục Gắn việc, nguồn): PostTask, PostSource

-- CreateTable
CREATE TABLE "PostTask" (
    "postId" TEXT NOT NULL,
    "taskId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "PostTask_pkey" PRIMARY KEY ("postId","taskId")
);

-- CreateTable
CREATE TABLE "PostSource" (
    "postId" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "PostSource_pkey" PRIMARY KEY ("postId","sourceId")
);

-- CreateIndex
CREATE INDEX "PostTask_taskId_idx" ON "PostTask"("taskId");

-- CreateIndex
CREATE INDEX "PostSource_sourceId_idx" ON "PostSource"("sourceId");

-- AddForeignKey
ALTER TABLE "PostTask" ADD CONSTRAINT "PostTask_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostTask" ADD CONSTRAINT "PostTask_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostSource" ADD CONSTRAINT "PostSource_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostSource" ADD CONSTRAINT "PostSource_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;
