-- CreateEnum
CREATE TYPE "TaskEventKind" AS ENUM ('propose', 'aiPropose', 'createAssign', 'createSignup', 'savePlan', 'approveAssign', 'approveSignup', 'acceptFollow', 'acceptDo', 'finish', 'complete');

-- CreateTable
CREATE TABLE "TaskEvent" (
    "id" SERIAL NOT NULL,
    "taskId" INTEGER NOT NULL,
    "kind" "TaskEventKind" NOT NULL,
    "byId" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "TaskEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TaskEvent_taskId_idx" ON "TaskEvent"("taskId");

-- AddForeignKey
ALTER TABLE "TaskEvent" ADD CONSTRAINT "TaskEvent_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskEvent" ADD CONSTRAINT "TaskEvent_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Việc đã có: dựng lịch sử từ các mốc thời gian (như bản mẫu)
INSERT INTO "TaskEvent" ("taskId", "kind", "byId", "at")
SELECT "id",
       (CASE WHEN "ai" THEN 'aiPropose'
             WHEN "approvedAt" IS NOT NULL OR "status" = 'proposed' THEN 'propose'
             WHEN "status" = 'signup' THEN 'createSignup'
             ELSE 'createAssign' END)::"TaskEventKind",
       "createdById", "createdAt"
FROM "Task";

INSERT INTO "TaskEvent" ("taskId", "kind", "byId", "at")
SELECT "id", (CASE WHEN "status" = 'signup' THEN 'approveSignup' ELSE 'approveAssign' END)::"TaskEventKind", "approvedById", "approvedAt"
FROM "Task" WHERE "approvedAt" IS NOT NULL;

INSERT INTO "TaskEvent" ("taskId", "kind", "byId", "at")
SELECT "id", 'acceptFollow', "followerId", "followerAcceptedAt" FROM "Task" WHERE "followerAcceptedAt" IS NOT NULL;

INSERT INTO "TaskEvent" ("taskId", "kind", "byId", "at")
SELECT "taskId", 'acceptDo', "userId", "acceptedAt" FROM "TaskDoer" WHERE "acceptedAt" IS NOT NULL;

INSERT INTO "TaskEvent" ("taskId", "kind", "byId", "at")
SELECT "taskId", 'finish', "userId", "finishedAt" FROM "TaskDoer" WHERE "finishedAt" IS NOT NULL;

INSERT INTO "TaskEvent" ("taskId", "kind", "byId", "at")
SELECT "id", 'complete', "followerId", "doneAt" FROM "Task" WHERE "doneAt" IS NOT NULL;
