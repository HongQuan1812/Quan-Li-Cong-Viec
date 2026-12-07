-- AlterTable
ALTER TABLE "Task" ADD COLUMN     "workGroupId" TEXT;

-- CreateTable
CREATE TABLE "WorkGroup" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskMyWorkGroup" (
    "taskId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "workGroupId" TEXT NOT NULL,

    CONSTRAINT "TaskMyWorkGroup_pkey" PRIMARY KEY ("taskId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "WorkGroup_teamId_nameKey_key" ON "WorkGroup"("teamId", "nameKey");

-- CreateIndex
CREATE INDEX "TaskMyWorkGroup_userId_idx" ON "TaskMyWorkGroup"("userId");

-- CreateIndex
CREATE INDEX "TaskMyWorkGroup_workGroupId_idx" ON "TaskMyWorkGroup"("workGroupId");

-- CreateIndex
CREATE INDEX "Task_workGroupId_idx" ON "Task"("workGroupId");

-- AddForeignKey
ALTER TABLE "Task" ADD CONSTRAINT "Task_workGroupId_fkey" FOREIGN KEY ("workGroupId") REFERENCES "WorkGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkGroup" ADD CONSTRAINT "WorkGroup_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskMyWorkGroup" ADD CONSTRAINT "TaskMyWorkGroup_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskMyWorkGroup" ADD CONSTRAINT "TaskMyWorkGroup_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskMyWorkGroup" ADD CONSTRAINT "TaskMyWorkGroup_workGroupId_fkey" FOREIGN KEY ("workGroupId") REFERENCES "WorkGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

