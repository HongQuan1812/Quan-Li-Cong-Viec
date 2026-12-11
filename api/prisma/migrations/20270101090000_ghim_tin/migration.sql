-- Ghim tin (docs 11, mục Ghim tin): ghim vào nhóm (PostTeamPin), ghim riêng (PostUserPin)

-- CreateTable
CREATE TABLE "PostTeamPin" (
    "postId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "byId" TEXT,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PostTeamPin_pkey" PRIMARY KEY ("postId","teamId")
);

-- CreateTable
CREATE TABLE "PostUserPin" (
    "postId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PostUserPin_pkey" PRIMARY KEY ("postId","userId")
);

-- CreateIndex
CREATE INDEX "PostTeamPin_teamId_idx" ON "PostTeamPin"("teamId");

-- CreateIndex
CREATE INDEX "PostUserPin_userId_idx" ON "PostUserPin"("userId");

-- AddForeignKey
ALTER TABLE "PostTeamPin" ADD CONSTRAINT "PostTeamPin_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostTeamPin" ADD CONSTRAINT "PostTeamPin_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostTeamPin" ADD CONSTRAINT "PostTeamPin_byId_fkey" FOREIGN KEY ("byId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostUserPin" ADD CONSTRAINT "PostUserPin_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostUserPin" ADD CONSTRAINT "PostUserPin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

