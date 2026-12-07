-- CreateTable
CREATE TABLE "MemberInfo" (
    "fieldId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "profileValueId" TEXT,
    "ownValue" TEXT,
    "ownFile" JSONB,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "MemberInfo_pkey" PRIMARY KEY ("fieldId","userId")
);

-- CreateIndex
CREATE INDEX "MemberInfo_teamId_userId_idx" ON "MemberInfo"("teamId", "userId");

-- CreateIndex
CREATE INDEX "MemberInfo_userId_idx" ON "MemberInfo"("userId");

-- CreateIndex
CREATE INDEX "MemberInfo_profileValueId_idx" ON "MemberInfo"("profileValueId");

-- AddForeignKey
ALTER TABLE "MemberInfo" ADD CONSTRAINT "MemberInfo_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "TeamInfoField"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberInfo" ADD CONSTRAINT "MemberInfo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberInfo" ADD CONSTRAINT "MemberInfo_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberInfo" ADD CONSTRAINT "MemberInfo_profileValueId_fkey" FOREIGN KEY ("profileValueId") REFERENCES "ProfileValue"("id") ON DELETE CASCADE ON UPDATE CASCADE;
