-- CreateTable
CREATE TABLE "NotifySetting" (
    "userId" TEXT NOT NULL,
    "remind" TEXT NOT NULL,
    "types" JSONB NOT NULL,
    "quietOn" BOOLEAN NOT NULL,
    "quietFrom" TEXT NOT NULL,
    "quietTo" TEXT NOT NULL,
    "quietWeekend" BOOLEAN NOT NULL,
    "batch" BOOLEAN NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "NotifySetting_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "NotifySetting" ADD CONSTRAINT "NotifySetting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
