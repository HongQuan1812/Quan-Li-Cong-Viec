-- Tài khoản Google Drive đã kết nối (bước 7a): mỗi người nhiều tài khoản, theo mã tài khoản Google (sub), refresh token đã mã hóa
CREATE TABLE "DriveAccount" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "googleSub" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "encryptedRefreshToken" TEXT,
    "connectedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DriveAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DriveAccount_userId_googleSub_key" ON "DriveAccount"("userId", "googleSub");

ALTER TABLE "DriveAccount" ADD CONSTRAINT "DriveAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
