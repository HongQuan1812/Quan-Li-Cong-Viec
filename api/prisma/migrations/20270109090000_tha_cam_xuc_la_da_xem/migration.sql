-- Thả cảm xúc là đã xem (docs 11): bù lượt xem cho người đã thả cảm xúc mà chưa có, lúc xem = lúc thả
INSERT INTO "PostRead" ("postId", "userId", "at")
SELECT "postId", "userId", "at" FROM "PostReaction"
ON CONFLICT DO NOTHING;
