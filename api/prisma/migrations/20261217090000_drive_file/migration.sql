-- CreateEnum
CREATE TYPE "DriveLostReason" AS ENUM ('deleted', 'disconnected', 'revoked', 'stopped');

-- AlterTable
ALTER TABLE "FileObject" ALTER COLUMN "storagePath" DROP NOT NULL,
ALTER COLUMN "sha256" DROP NOT NULL,
ADD COLUMN "driveFileId" TEXT,
ADD COLUMN "driveUserId" TEXT,
ADD COLUMN "driveGoogleSub" TEXT,
ADD COLUMN "driveEmail" TEXT,
ADD COLUMN "driveMimeType" TEXT,
ADD COLUMN "driveModifiedAt" TIMESTAMPTZ(3),
ADD COLUMN "driveWebViewLink" TEXT,
ADD COLUMN "driveLostReason" "DriveLostReason";
