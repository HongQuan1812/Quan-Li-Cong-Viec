-- CreateEnum
CREATE TYPE "TeamInfoFieldKind" AS ENUM ('text', 'long', 'amount', 'number', 'date', 'phone', 'email', 'file', 'choice', 'multi');

-- CreateTable
CREATE TABLE "TeamInfoField" (
    "id" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" "TeamInfoFieldKind" NOT NULL,
    "required" BOOLEAN NOT NULL DEFAULT true,
    "help" TEXT NOT NULL DEFAULT '',
    "placeholder" TEXT NOT NULL DEFAULT '',
    "options" TEXT[],
    "position" INTEGER NOT NULL,

    CONSTRAINT "TeamInfoField_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TeamInfoField_teamId_idx" ON "TeamInfoField"("teamId");

-- AddForeignKey
ALTER TABLE "TeamInfoField" ADD CONSTRAINT "TeamInfoField_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
