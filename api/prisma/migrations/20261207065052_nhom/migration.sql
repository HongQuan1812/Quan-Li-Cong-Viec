-- CreateEnum
CREATE TYPE "TeamVisibility" AS ENUM ('private', 'public');

-- CreateEnum
CREATE TYPE "TeamPermission" AS ENUM ('manage', 'invite', 'approveMembers', 'viewMembers', 'viewInfo', 'settings', 'seeAll', 'create', 'approve', 'viewSources', 'editSources', 'shareSources', 'postNews', 'manageNews');

-- CreateTable
CREATE TABLE "Team" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tag" TEXT,
    "nameTagKey" TEXT,
    "personal" BOOLEAN NOT NULL DEFAULT false,
    "visibility" "TeamVisibility" NOT NULL DEFAULT 'private',
    "approveIn" BOOLEAN NOT NULL DEFAULT false,
    "approveOut" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Team_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "permissions" "TeamPermission"[],
    "position" INTEGER NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Member" (
    "teamId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "joinedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Member_pkey" PRIMARY KEY ("teamId","userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Team_nameTagKey_key" ON "Team"("nameTagKey");

-- CreateIndex
CREATE INDEX "Team_visibility_idx" ON "Team"("visibility");

-- CreateIndex
CREATE INDEX "Role_teamId_idx" ON "Role"("teamId");

-- CreateIndex
CREATE INDEX "Member_userId_idx" ON "Member"("userId");

-- CreateIndex
CREATE INDEX "Member_roleId_idx" ON "Member"("roleId");

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Team" ADD CONSTRAINT "Team_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Role" ADD CONSTRAINT "Role_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Member" ADD CONSTRAINT "Member_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- Nhóm cá nhân cho các tài khoản đã có (tài khoản tạo sau đó có nhóm cá nhân ngay lúc tạo: api/src/teams/personal-team.ts)
INSERT INTO "Team" ("id", "name", "personal", "createdById", "ownerId")
SELECT 'p-' || "id", 'Cá nhân', true, "id", "id" FROM "User";

INSERT INTO "Role" ("id", "teamId", "name", "permissions", "position")
SELECT 'p-' || "id" || '-r1', 'p-' || "id", 'Cá nhân',
       ARRAY['manage', 'invite', 'approveMembers', 'viewMembers', 'viewInfo', 'settings', 'seeAll', 'create', 'approve', 'viewSources', 'editSources', 'shareSources', 'postNews', 'manageNews']::"TeamPermission"[], 0
FROM "User";

INSERT INTO "Member" ("teamId", "userId", "roleId")
SELECT 'p-' || "id", "id", 'p-' || "id" || '-r1' FROM "User";
