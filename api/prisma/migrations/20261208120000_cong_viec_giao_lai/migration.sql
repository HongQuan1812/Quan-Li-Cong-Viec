-- CreateEnum
CREATE TYPE "TaskGoneRole" AS ENUM ('follow', 'do');

-- AlterEnum
ALTER TYPE "TaskEventKind" ADD VALUE 'sendBack';

-- AlterTable
ALTER TABLE "TaskEvent" ADD COLUMN     "regiveId" INTEGER;

-- CreateTable
CREATE TABLE "TaskRegive" (
    "id" SERIAL NOT NULL,
    "taskId" INTEGER NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,
    "doneAt" TIMESTAMPTZ(3),

    CONSTRAINT "TaskRegive_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskRegiveGone" (
    "regiveId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "role" "TaskGoneRole" NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "TaskRegiveGone_pkey" PRIMARY KEY ("regiveId","userId","role")
);

-- CreateIndex
CREATE INDEX "TaskRegive_taskId_idx" ON "TaskRegive"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "TaskEvent_regiveId_key" ON "TaskEvent"("regiveId");

-- AddForeignKey
ALTER TABLE "TaskEvent" ADD CONSTRAINT "TaskEvent_regiveId_fkey" FOREIGN KEY ("regiveId") REFERENCES "TaskRegive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskRegive" ADD CONSTRAINT "TaskRegive_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskRegiveGone" ADD CONSTRAINT "TaskRegiveGone_regiveId_fkey" FOREIGN KEY ("regiveId") REFERENCES "TaskRegive"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskRegiveGone" ADD CONSTRAINT "TaskRegiveGone_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

