-- Nguồn gắn với việc (6e): ô Nguồn của form việc, Công việc gắn nguồn này, trạng thái trích việc, Lịch sử của nguồn
CREATE TABLE "TaskSource" (
    "taskId" INTEGER NOT NULL,
    "sourceId" TEXT NOT NULL,
    "linkedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "linkedById" TEXT,

    CONSTRAINT "TaskSource_pkey" PRIMARY KEY ("taskId","sourceId")
);

CREATE INDEX "TaskSource_sourceId_idx" ON "TaskSource"("sourceId");

ALTER TABLE "TaskSource" ADD CONSTRAINT "TaskSource_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskSource" ADD CONSTRAINT "TaskSource_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE NO ACTION ON UPDATE CASCADE;
ALTER TABLE "TaskSource" ADD CONSTRAINT "TaskSource_linkedById_fkey" FOREIGN KEY ("linkedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
