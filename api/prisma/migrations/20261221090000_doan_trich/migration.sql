-- CreateTable
CREATE TABLE "TaskCite" (
    "id" TEXT NOT NULL,
    "taskId" INTEGER NOT NULL,
    "fileId" TEXT NOT NULL,
    "place" JSONB NOT NULL,
    "text" TEXT NOT NULL,
    "byId" TEXT,
    "ai" BOOLEAN NOT NULL DEFAULT false,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskCite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaskCite_taskId_idx" ON "TaskCite"("taskId");

-- CreateIndex
CREATE INDEX "TaskCite_fileId_idx" ON "TaskCite"("fileId");

-- AddForeignKey
ALTER TABLE "TaskCite" ADD CONSTRAINT "TaskCite_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCite" ADD CONSTRAINT "TaskCite_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "FileObject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskCite" ADD CONSTRAINT "TaskCite_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
