-- Xóa tài khoản (docs 08): đánh dấu, giữ dòng
ALTER TABLE "User" ADD COLUMN "deletedAt" TIMESTAMPTZ(3);

-- Bầu chủ nhóm: nhóm tạm chưa có chủ nhóm, giờ hết hạn
ALTER TABLE "Team" ALTER COLUMN "ownerId" DROP NOT NULL;
ALTER TABLE "Team" ADD COLUMN "ownerVoteEndsAt" TIMESTAMPTZ(3);

CREATE TABLE "TeamOwnerVote" (
    "teamId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "candidateId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TeamOwnerVote_pkey" PRIMARY KEY ("teamId","voterId")
);
CREATE INDEX "TeamOwnerVote_candidateId_idx" ON "TeamOwnerVote"("candidateId");
ALTER TABLE "TeamOwnerVote" ADD CONSTRAINT "TeamOwnerVote_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeamOwnerVote" ADD CONSTRAINT "TeamOwnerVote_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TeamOwnerVote" ADD CONSTRAINT "TeamOwnerVote_candidateId_fkey" FOREIGN KEY ("candidateId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
