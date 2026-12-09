-- AlterTable
ALTER TABLE "FileObject" ADD COLUMN "driveStopped" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "copiedFromDriveEmail" TEXT,
ADD COLUMN "copiedFromDriveByName" TEXT,
ADD COLUMN "copiedFromDriveAt" TIMESTAMPTZ(3);
