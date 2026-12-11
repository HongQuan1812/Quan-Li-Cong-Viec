-- Tin về lời mời, yêu cầu vào ra nhóm (docs 12, mục Gửi tin): gắn với việc chờ của nhóm, xử lí xong thì xóa theo
ALTER TABLE "Notification" ADD COLUMN "requestId" TEXT;

CREATE INDEX "Notification_requestId_idx" ON "Notification"("requestId");

ALTER TABLE "Notification" ADD CONSTRAINT "Notification_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "MembershipRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
