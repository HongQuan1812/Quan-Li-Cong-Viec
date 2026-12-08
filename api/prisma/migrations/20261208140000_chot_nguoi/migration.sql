-- AlterEnum
ALTER TYPE "TaskEventKind" ADD VALUE 'arrange';

-- AlterTable
ALTER TABLE "TaskDoer" ADD COLUMN     "arrangedReason" TEXT;
