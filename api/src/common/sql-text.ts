/* Biểu thức SQL dùng chung cho các danh sách (ListSource): giờ Việt Nam, tên người, chữ của văn bản có định dạng. */
import { Prisma } from '../generated/prisma/client';

/**
 * Thời điểm theo giờ Việt Nam dạng 'YYYY-MM-DDTHH:mm' (toVietnamTime của shared).
 * @param moment  biểu thức thời điểm
 * @returns       biểu thức chữ; không có: NULL
 */
export const vietnamTimeSql = (moment: Prisma.Sql) => Prisma.sql`to_char(${moment} AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD"T"HH24:MI')`;

/**
 * Tên một người (chữ hiện ở ô, để tìm kiếm, sắp xếp).
 * @param userId  biểu thức id người
 * @returns       biểu thức chữ
 */
export const userNameSql = (userId: Prisma.Sql) => Prisma.sql`(SELECT u.name FROM "User" u WHERE u.id = ${userId})`;

/**
 * Chữ của một văn bản có định dạng (JSON của Tiptap): các đoạn chữ nối lại, để ô tìm tìm được trong nội dung.
 * @param doc  biểu thức cột JSONB, vd Prisma.sql`t.content`
 * @returns    biểu thức chữ
 */
export const richTextSql = (doc: Prisma.Sql) => Prisma.sql`(SELECT string_agg(part #>> '{}', ' ') FROM jsonb_path_query(${doc}, 'strict $.**.text') part)`;
