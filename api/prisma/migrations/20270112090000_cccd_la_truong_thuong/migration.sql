-- CCCD không còn là trường cố định của hồ sơ (docs 02, 08): thành trường thường, chủ hồ sơ tự sửa, xóa được.
-- Ai đã điền thì giữ nguyên trường, giá trị, nhãn và chỗ nhóm đang dùng. Trường chưa có giá trị nào thì bỏ.
DELETE FROM "ProfileField"
WHERE "fixedKey" = 'cccd'
  AND NOT EXISTS (SELECT 1 FROM "ProfileValue" WHERE "ProfileValue"."fieldId" = "ProfileField"."id");

UPDATE "ProfileField" SET "fixedKey" = NULL WHERE "fixedKey" = 'cccd';
