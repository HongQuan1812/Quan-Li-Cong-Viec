-- 6c Chia sẻ nguồn: các nhóm được chia sẻ của mỗi nguồn
CREATE TABLE "SourceShare" (
    "sourceId" TEXT NOT NULL,
    "teamId" TEXT NOT NULL,

    CONSTRAINT "SourceShare_pkey" PRIMARY KEY ("sourceId","teamId")
);

CREATE INDEX "SourceShare_teamId_idx" ON "SourceShare"("teamId");

ALTER TABLE "SourceShare" ADD CONSTRAINT "SourceShare_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "Source"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "SourceShare" ADD CONSTRAINT "SourceShare_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;
