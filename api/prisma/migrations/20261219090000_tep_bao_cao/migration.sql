-- CreateTable
CREATE TABLE "TaskReportFile" (
    "fileId" TEXT NOT NULL,
    "reportId" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "TaskReportFile_pkey" PRIMARY KEY ("fileId")
);

-- CreateIndex
CREATE INDEX "TaskReportFile_reportId_idx" ON "TaskReportFile"("reportId");

-- AddForeignKey
ALTER TABLE "TaskReportFile" ADD CONSTRAINT "TaskReportFile_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "FileObject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskReportFile" ADD CONSTRAINT "TaskReportFile_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "TaskReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
