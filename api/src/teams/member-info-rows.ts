/* Đọc câu trả lời thông tin thành viên (bảng MemberInfo): giá trị của câu trả lời, câu nào còn dùng được.
   Dùng chung cho thông tin thành viên, nhóm (trường mình đã điền), bảng thành viên (Đủ / Thiếu), thiết lập, hồ sơ Tôi. */
import { fitsInfoField, type InfoFieldShape } from '@qlcv/shared';
import { Prisma } from '../generated/prisma/client';

/** Đọc câu trả lời kèm giá trị trong hồ sơ và trường của giá trị đó (Từ trang Tôi), tệp (trường Tệp: tự điền hoặc của giá trị trong hồ sơ). */
export const MEMBER_INFO_INCLUDE = {
  ownFile: true,
  profileValue: { include: { field: { select: { id: true, label: true, fixedKey: true } }, file: true } },
} satisfies Prisma.MemberInfoInclude;

export type MemberInfoRow = Prisma.MemberInfoGetPayload<{ include: typeof MEMBER_INFO_INCLUDE }>;

/** Phần của câu trả lời cần để biết giá trị. */
type AnswerSource = { fieldId: string; ownValue: string | null; profileValue: { value: string } | null };

/**
 * Giá trị của một câu trả lời: tự điền, hoặc giá trị trong hồ sơ đang nối tới.
 * @param row  câu trả lời
 * @returns    giá trị
 */
export const answerTextOf = (row: AnswerSource): string => row.profileValue?.value ?? row.ownValue ?? '';

/**
 * Các câu trả lời còn dùng được của một người: trường còn trong nhóm, giá trị hợp với trường (câu chọn: trùng lựa chọn).
 * @param fields  các trường của nhóm
 * @param rows    các câu trả lời của người đó ở nhóm
 * @returns       câu trả lời theo id trường
 */
export function usableAnswers<Row extends AnswerSource>(fields: readonly (InfoFieldShape & { id: string })[], rows: readonly Row[]): Map<string, Row> {
  const usable = new Map<string, Row>();
  for (const field of fields) {
    const row = rows.find((candidate) => candidate.fieldId === field.id);
    if (row && fitsInfoField(field, answerTextOf(row))) usable.set(field.id, row);
  }
  return usable;
}

/**
 * Số trường bắt buộc chưa điền của một người.
 * @param fields  các trường của nhóm
 * @param rows    các câu trả lời của người đó ở nhóm
 * @returns       số trường thiếu
 */
export function missingRequiredCount(fields: readonly (InfoFieldShape & { id: string; required: boolean })[], rows: readonly AnswerSource[]): number {
  const usable = usableAnswers(fields, rows);
  return fields.filter((field) => field.required && !usable.has(field.id)).length;
}

/**
 * Số trường bắt buộc chưa điền của một người, đếm trong SQL (bảng thành viên lọc, sắp xếp theo cột Thông tin ở database).
 * Cùng luật với missingRequiredCount: câu trả lời dùng được khi có (giá trị tự điền hoặc từ hồ sơ), câu chọn thì trùng lựa chọn của trường
 * (Chọn nhiều: có ít nhất một phần, mọi phần đều là lựa chọn; fitsInfoField của shared).
 * @param teamId  biểu thức id nhóm
 * @param userId  biểu thức id người
 * @returns       biểu thức số
 */
export function missingRequiredCountSql(teamId: Prisma.Sql, userId: Prisma.Sql): Prisma.Sql {
  const parts = Prisma.sql`unnest(string_to_array(answer.text, ',')) AS part WHERE btrim(part) <> ''`;
  return Prisma.sql`(
    SELECT count(*)::int FROM "TeamInfoField" f
    WHERE f."teamId" = ${teamId} AND f.required AND NOT EXISTS (
      SELECT 1 FROM "MemberInfo" a LEFT JOIN "ProfileValue" pv ON pv.id = a."profileValueId",
        LATERAL (SELECT coalesce(pv.value, a."ownValue", '') AS text) AS answer
      WHERE a."fieldId" = f.id AND a."userId" = ${userId} AND CASE f.kind
        WHEN 'choice' THEN btrim(answer.text) = ANY (f.options)
        WHEN 'multi' THEN EXISTS (SELECT 1 FROM ${parts}) AND NOT EXISTS (SELECT 1 FROM ${parts} AND NOT (btrim(part) = ANY (f.options)))
        ELSE TRUE END))`;
}

/**
 * Gom câu trả lời theo người.
 * @param rows  các câu trả lời (có userId)
 * @returns     câu trả lời theo id người dùng
 */
export function groupAnswersByUser<Row extends { userId: string }>(rows: readonly Row[]): Map<string, Row[]> {
  const grouped = new Map<string, Row[]>();
  for (const row of rows) grouped.set(row.userId, [...(grouped.get(row.userId) ?? []), row]);
  return grouped;
}
