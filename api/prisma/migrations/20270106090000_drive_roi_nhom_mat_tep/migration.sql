-- Người chọn tệp rời / bị bỏ khỏi nhóm: tệp Drive thành Mất tệp (lí do left), không chép lên máy chủ nữa
ALTER TYPE "DriveLostReason" ADD VALUE 'left';

-- AlterTable
ALTER TABLE "FileObject" DROP COLUMN "copiedFromDriveEmail",
DROP COLUMN "copiedFromDriveByName",
DROP COLUMN "copiedFromDriveAt";
