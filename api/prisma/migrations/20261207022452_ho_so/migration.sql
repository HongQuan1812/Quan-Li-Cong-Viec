-- CreateEnum
CREATE TYPE "ProfileFieldKind" AS ENUM ('text', 'long', 'amount', 'number', 'date', 'phone', 'email', 'file');

-- CreateTable
CREATE TABLE "ProfileField" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "fixedKey" TEXT,
    "label" TEXT NOT NULL,
    "kind" "ProfileFieldKind" NOT NULL,
    "settings" JSONB,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ProfileField_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfileValue" (
    "id" TEXT NOT NULL,
    "fieldId" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "file" JSONB,
    "note" TEXT NOT NULL DEFAULT '',
    "position" INTEGER NOT NULL,

    CONSTRAINT "ProfileValue_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProfileField_userId_idx" ON "ProfileField"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ProfileField_userId_fixedKey_key" ON "ProfileField"("userId", "fixedKey");

-- CreateIndex
CREATE INDEX "ProfileValue_fieldId_idx" ON "ProfileValue"("fieldId");

-- AddForeignKey
ALTER TABLE "ProfileField" ADD CONSTRAINT "ProfileField_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfileValue" ADD CONSTRAINT "ProfileValue_fieldId_fkey" FOREIGN KEY ("fieldId") REFERENCES "ProfileField"("id") ON DELETE CASCADE ON UPDATE CASCADE;
