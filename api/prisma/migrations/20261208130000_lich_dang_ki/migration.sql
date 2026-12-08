-- AlterEnum
ALTER TYPE "TaskEventKind" ADD VALUE 'read';
ALTER TYPE "TaskEventKind" ADD VALUE 'register';

-- CreateTable
CREATE TABLE "TaskRegistration" (
    "taskId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TaskRegistration_pkey" PRIMARY KEY ("taskId","userId")
);

-- CreateTable
CREATE TABLE "TaskRead" (
    "taskId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TaskRead_pkey" PRIMARY KEY ("taskId","userId")
);

-- CreateIndex
CREATE INDEX "TaskRegistration_userId_idx" ON "TaskRegistration"("userId");

-- CreateIndex
CREATE INDEX "TaskRead_userId_idx" ON "TaskRead"("userId");

-- AddForeignKey
ALTER TABLE "TaskRegistration" ADD CONSTRAINT "TaskRegistration_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskRegistration" ADD CONSTRAINT "TaskRegistration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskRead" ADD CONSTRAINT "TaskRead_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskRead" ADD CONSTRAINT "TaskRead_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
