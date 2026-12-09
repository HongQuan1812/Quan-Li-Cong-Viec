/* Thông tin thành viên (docs 08): điền thông tin của mình cho nhóm, xem thông tin một thành viên, kiểm và ghi câu trả lời (dùng lại khi tham gia nhóm).
   Luật (giá trị hợp với trường, kiểm theo kiểu, gợi ý, trường bắt buộc) gọi hàm của shared, không viết lại.
   Trường Tệp: tự điền là tệp gửi kèm lúc lưu (multipart, memberInfoFilePart), ghi cùng giao dịch với câu trả lời; không gửi tệp mới thì giữ tệp đang nộp.
   Từ trang Tôi chỉ nhận tệp hợp định dạng, dung lượng của trường. */
import { Injectable } from '@nestjs/common';
import {
  FIXED_PROFILE_FIELDS,
  MEMBER_INFO_MESSAGES,
  MEMBER_INFO_RULE_MESSAGES,
  fitsInfoField,
  infoAnswerError,
  infoFileError,
  isSameProfileFieldName,
  memberInfoFilePart,
  maskCccd,
  missingRequiredInfoFields,
  normalizeInfoAnswer,
  profileKindOfInfoField,
  suggestInfoValue,
  type FixedProfileFieldKey,
  type InfoFileRule,
  type MemberInfoAnswer,
  type MemberInfoSheet,
  type SaveMemberInfoRequest,
  type TeamAccess,
  type TeamInfoField,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { FilesService, sourceFileOf, type UploadedFile } from '../files/files.service';
import type { FileObject, Prisma } from '../generated/prisma/client';
import { memberInfoAccessOf } from './member-info-access';
import { MEMBER_INFO_INCLUDE, answerTextOf, usableAnswers, type MemberInfoRow } from './member-info-rows';
import { TEAM_INFO_FIELD_SELECT, toTeamInfoField } from './team-settings.service';

/** Một kết nối database: PrismaService, hoặc transaction đang chạy. */
type Database = Prisma.TransactionClient;

/** Một người, đủ để ghi đầu thông tin: id, họ tên, email. */
type Person = { id: string; name: string; email: string };

/**
 * Định dạng, dung lượng một trường Tệp của nhóm nhận.
 * @param field  trường (cột accept, maxMb của bảng, hoặc accept, maxMB của hợp đồng)
 * @returns      luật kiểm tệp
 */
const fileRuleOf = (field: { accept: readonly string[] } & ({ maxMb: number } | { maxMB: number })): InfoFileRule => ({
  accept: field.accept as InfoFileRule['accept'],
  maxMB: 'maxMb' in field ? field.maxMb : field.maxMB,
});

/** Cách dựng thông tin: của mình (ghi nguồn, gợi ý) hay người khác; có hiện CCCD đủ không. */
interface SheetMode {
  own: boolean;
  showCccd: boolean;
}

@Injectable()
export class MemberInfoService {
  /**
   * @param prisma        kết nối database
   * @param filesService  nhận tệp tự điền, xóa tệp không còn dùng
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly filesService: FilesService,
  ) {}

  /**
   * Thông tin của mình cho một nhóm, kèm gợi ý. Xem được khi: là thành viên, được mời, đang xin vào, hoặc nhóm công khai (điền trước khi tham gia).
   * @param teamId  id nhóm
   * @param me      người đang đăng nhập
   * @returns       theo MemberInfoSheetSchema
   * @throws        404 nhóm không có, nhóm cá nhân, nhóm riêng tư mình không liên quan
   */
  async findMySheet(teamId: string, me: Person): Promise<MemberInfoSheet> {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });
    if (!team || team.personal) throw new ApiException(404, MEMBER_INFO_MESSAGES[404]);
    const [membership, request] = await Promise.all([
      this.prisma.member.findUnique({ where: { teamId_userId: { teamId, userId: me.id } } }),
      this.prisma.membershipRequest.findUnique({ where: { teamId_userId: { teamId, userId: me.id } } }),
    ]);
    if (!membership && !request && team.visibility !== 'public') throw new ApiException(404, MEMBER_INFO_MESSAGES[404]);
    return this.buildSheet(team, me, { own: true, showCccd: false });
  }

  /**
   * Lưu thông tin của mình (guard đã kiểm là thành viên): thay toàn bộ câu trả lời ở nhóm.
   * @param teamId     id nhóm
   * @param me         người đang đăng nhập
   * @param infoInput  câu trả lời theo id trường
   * @param uploads    tệp gửi kèm theo tên trường multipart (tệp tự điền mới: memberInfoFilePart)
   * @returns          thông tin sau khi lưu
   * @throws           422 giá trị sai, tệp sai định dạng, quá cỡ, giá trị không có trong hồ sơ, thiếu trường bắt buộc
   */
  async saveMine(teamId: string, me: Person, infoInput: SaveMemberInfoRequest, uploads: ReadonlyMap<string, UploadedFile>): Promise<MemberInfoSheet> {
    await this.withAnswerFiles(infoInput, uploads, (transaction, newFiles) => this.writeAnswers(transaction, teamId, me.id, infoInput, newFiles));
    await this.filesService.removeUnused();
    const team = await this.prisma.team.findUniqueOrThrow({ where: { id: teamId } });
    return this.buildSheet(team, me, { own: true, showCccd: false });
  }

  /**
   * Thông tin một thành viên (quyền Xem thông tin thành viên), hoặc một người đang xin vào (quyền Duyệt thành viên). Thông tin của chính mình luôn xem được.
   * @param team      nhóm (guard đã kiểm mình là thành viên)
   * @param access    quyền của mình ở nhóm
   * @param viewerId  id của mình
   * @param userId    người cần xem
   * @param showCccd  true = trả CCCD đủ
   * @returns         theo MemberInfoSheetSchema
   * @throws          404 người đó không ở nhóm, không xin vào · 403 thiếu quyền
   */
  async findMemberSheet(team: { id: string; name: string }, access: TeamAccess, viewerId: string, userId: string, showCccd: boolean): Promise<MemberInfoSheet> {
    // Quyền: thành viên cần Xem thông tin thành viên (trừ chính mình), người xin vào cần Duyệt thành viên
    const target = await this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true } });
    const infoAccess = target ? await memberInfoAccessOf(this.prisma, team.id, access, viewerId, userId) : 'notFound';
    if (infoAccess === 'notFound') throw new ApiException(404, MEMBER_INFO_MESSAGES.memberNotFound);
    if (infoAccess === 'forbidden') throw new ApiException(403, MEMBER_INFO_MESSAGES.forbidden);
    return this.buildSheet(team, target!, { own: userId === viewerId, showCccd });
  }

  /**
   * Lưu tệp tự điền mới (của các trường có câu trả lời) rồi ghi phần còn lại trong cùng một giao dịch; không ghi được thì xóa tệp vừa lưu.
   * Dùng khi lưu thông tin và khi tham gia nhóm.
   * @param infoInput  câu trả lời theo id trường
   * @param uploads    tệp gửi kèm theo tên trường multipart
   * @param write      ghi câu trả lời (và phần khác), nhận tệp vừa lưu theo id trường
   * @returns          giá trị write trả về
   */
  withAnswerFiles<Result>(
    infoInput: SaveMemberInfoRequest,
    uploads: ReadonlyMap<string, UploadedFile>,
    write: (transaction: Database, newFiles: ReadonlyMap<string, FileObject>) => Promise<Result>,
  ): Promise<Result> {
    const fileUploads = Object.keys(infoInput.answers).flatMap((fieldId) => {
      const upload = uploads.get(memberInfoFilePart(fieldId));
      return upload ? [{ fieldId, upload }] : [];
    });
    return this.filesService.withStored(
      fileUploads.map(({ upload }) => upload),
      (transaction, files) => write(transaction, new Map(fileUploads.map(({ fieldId }, index) => [fieldId, files[index]!]))),
    );
  }

  /**
   * Kiểm rồi ghi câu trả lời của một người cho một nhóm (thay toàn bộ câu cũ). Dùng khi lưu thông tin và khi tham gia nhóm.
   * Tệp tự điền bị thay / bỏ không xóa ở đây: nơi gọi gọi FilesService.removeUnused sau khi ghi xong.
   * @param database   transaction đang chạy
   * @param teamId     id nhóm
   * @param userId     người điền
   * @param infoInput  câu trả lời theo id trường
   * @param newFiles   tệp tự điền vừa lưu theo id trường (withAnswerFiles)
   * @throws           422 trường không có, giá trị sai, tệp sai định dạng, quá cỡ, giá trị không có trong hồ sơ của người đó, thiếu trường bắt buộc
   */
  async writeAnswers(database: Database, teamId: string, userId: string, infoInput: SaveMemberInfoRequest, newFiles: ReadonlyMap<string, FileObject>): Promise<void> {
    const [fields, oldRows] = await Promise.all([
      database.teamInfoField.findMany({ where: { teamId }, orderBy: { position: 'asc' } }),
      database.memberInfo.findMany({ where: { teamId, userId } }),
    ]);
    const answerRows: Prisma.MemberInfoCreateManyInput[] = [];

    // Từng câu: tự điền thì chuẩn hóa, kiểm theo kiểu (bỏ trống thì bỏ); từ trang Tôi thì giá trị phải của mình, cùng kiểu, hợp với trường
    for (const [fieldId, answer] of Object.entries(infoInput.answers)) {
      const field = fields.find((candidate) => candidate.id === fieldId);
      if (!field) throw new ApiException(422, MEMBER_INFO_MESSAGES[422]);
      // Tự điền trường Tệp: tệp mới gửi kèm (kiểm định dạng, dung lượng của trường) hoặc tệp đang nộp (giữ nguyên); không có tệp thì bỏ trống
      if (answer.source === 'own' && field.kind === 'file') {
        const newFile = newFiles.get(fieldId);
        const error = newFile && infoFileError(fileRuleOf(field), { name: newFile.name, size: newFile.sizeBytes });
        if (error) throw new ApiException(422, MEMBER_INFO_MESSAGES.fieldInvalid(field.label, error));
        const current = oldRows.find((row) => row.fieldId === fieldId && row.ownFileId);
        const file = newFile ? { name: newFile.name, id: newFile.id } : current && { name: current.ownValue ?? '', id: current.ownFileId! };
        if (file) answerRows.push({ fieldId, userId, teamId, ownValue: file.name, ownFileId: file.id, profileValueId: null });
        continue;
      }
      if (answer.source === 'own') {
        const value = normalizeInfoAnswer(field, answer.value);
        if (!value) continue;
        const error = infoAnswerError(field, value);
        if (error) throw new ApiException(422, MEMBER_INFO_MESSAGES.fieldInvalid(field.label, error));
        answerRows.push({ fieldId, userId, teamId, ownValue: value, profileValueId: null });
        continue;
      }
      const profileValue = await database.profileValue.findFirst({ where: { id: answer.profileValueId, field: { userId } }, include: { field: true, file: true } });
      if (!profileValue) throw new ApiException(422, MEMBER_INFO_MESSAGES.valueNotFound);
      if (profileValue.field.kind !== profileKindOfInfoField(field.kind) || !fitsInfoField(field, profileValue.value)) {
        throw new ApiException(422, MEMBER_INFO_MESSAGES.fieldInvalid(field.label, MEMBER_INFO_RULE_MESSAGES.pickValue));
      }
      // Tệp trong hồ sơ: hợp định dạng, dung lượng của trường
      const fileError = field.kind === 'file' && profileValue.file && infoFileError(fileRuleOf(field), { name: profileValue.file.name, size: profileValue.file.sizeBytes });
      if (fileError) throw new ApiException(422, MEMBER_INFO_MESSAGES.fieldInvalid(field.label, fileError));
      answerRows.push({ fieldId, userId, teamId, ownValue: null, profileValueId: profileValue.id });
    }

    // Đủ trường bắt buộc
    const missing = missingRequiredInfoFields(fields, answerRows.map((row) => row.fieldId));
    if (missing.length) throw new ApiException(422, MEMBER_INFO_MESSAGES.missingRequired(missing.map((field) => field.label)));

    await this.deleteAnswers(database, teamId, userId);
    await database.memberInfo.createMany({ data: answerRows });
  }

  /**
   * Xóa mọi câu trả lời của một người ở một nhóm (rời nhóm, bị bỏ, yêu cầu vào bị từ chối / hủy).
   * @param database  kết nối (hoặc transaction)
   * @param teamId    id nhóm
   * @param userId    người đó
   */
  async deleteAnswers(database: Database, teamId: string, userId: string): Promise<void> {
    await database.memberInfo.deleteMany({ where: { teamId, userId } });
  }

  /**
   * Dựng thông tin một người cho một nhóm: các trường, câu trả lời còn dùng được; của mình thì kèm nguồn, gợi ý cho trường chưa điền.
   * @param team    nhóm
   * @param person  người có thông tin
   * @param mode    của mình hay người khác, hiện CCCD đủ không
   * @returns       theo MemberInfoSheetSchema
   */
  private async buildSheet(team: { id: string; name: string }, person: Person, mode: SheetMode): Promise<MemberInfoSheet> {
    const [fieldRows, answerRows] = await Promise.all([
      this.prisma.teamInfoField.findMany({ where: { teamId: team.id }, orderBy: { position: 'asc' }, select: TEAM_INFO_FIELD_SELECT }),
      this.prisma.memberInfo.findMany({ where: { teamId: team.id, userId: person.id }, include: MEMBER_INFO_INCLUDE }),
    ]);
    const fields = fieldRows.map(toTeamInfoField);
    const usable = usableAnswers(fields, answerRows);

    // Câu trả lời theo id trường
    const answers: Record<string, MemberInfoAnswer> = {};
    for (const [fieldId, row] of usable) answers[fieldId] = this.toAnswer(fields.find((field) => field.id === fieldId)!, row, mode);

    // Gợi ý (chỉ của mình) cho các trường chưa điền
    const suggestions = mode.own ? await this.suggestionsFor(team.id, person.id, fields.filter((field) => !usable.has(field.id))) : {};
    return { team: { id: team.id, name: team.name }, user: { id: person.id, name: person.name, email: person.email }, fields, answers, suggestions };
  }

  /**
   * Một câu trả lời theo hợp đồng. CCCD che: người khác thì che giá trị trường CCCD (từ hồ sơ hay tự điền) trừ khi bấm Hiện;
   * của mình chỉ che giá trị lấy từ trường CCCD của hồ sơ (như trang Tôi), giá trị tự điền để nguyên để sửa.
   * @param field  trường của nhóm
   * @param row    câu trả lời
   * @param mode   của mình hay người khác, hiện CCCD đủ không
   * @returns      theo MemberInfoAnswerSchema
   */
  private toAnswer(field: TeamInfoField, row: MemberInfoRow, mode: SheetMode): MemberInfoAnswer {
    const fromCccdField = (row.profileValue?.field.fixedKey as FixedProfileFieldKey | null | undefined) === 'cccd';
    const masked = !mode.showCccd && (fromCccdField || (!mode.own && isSameProfileFieldName(field.label, FIXED_PROFILE_FIELDS.cccd.label)));
    const value = answerTextOf(row);
    return {
      value: masked ? maskCccd(value)! : value,
      note: row.profileValue?.note ?? '',
      masked,
      file: row.ownFile || row.profileValue?.file ? sourceFileOf((row.ownFile ?? row.profileValue?.file)!) : null,
      source: mode.own ? (row.profileValue ? 'profile' : 'own') : null,
      profileFieldId: mode.own ? (row.profileValue?.field.id ?? null) : null,
      profileValueId: mode.own ? (row.profileValue?.id ?? null) : null,
      profileFieldLabel: mode.own ? (row.profileValue?.field.label ?? null) : null,
    };
  }

  /**
   * Gợi ý giá trị trong hồ sơ cho các trường mình chưa điền (suggestInfoValue của shared).
   * @param teamId  nhóm đang điền
   * @param userId  id của mình
   * @param fields  các trường chưa điền
   * @returns       gợi ý theo id trường
   */
  private async suggestionsFor(teamId: string, userId: string, fields: readonly TeamInfoField[]): Promise<MemberInfoSheet['suggestions']> {
    if (!fields.length) return {};
    const [profileFields, otherAnswers] = await Promise.all([
      this.prisma.profileField.findMany({ where: { userId }, orderBy: { position: 'asc' }, include: { values: { orderBy: { position: 'asc' }, include: { file: true } } } }),
      // Chỗ mình đã nối giá trị trong hồ sơ ở các nhóm khác đang ở, nhóm cũ trước
      this.prisma.memberInfo.findMany({
        where: { userId, teamId: { not: teamId }, profileValueId: { not: null }, team: { members: { some: { userId } } } },
        include: { field: { select: { label: true, kind: true } }, profileValue: { select: { fieldId: true } } },
        orderBy: { team: { createdAt: 'asc' } },
      }),
    ]);
    const otherLinks = otherAnswers.map((row) => ({
      fieldLabel: row.field.label,
      fieldKind: row.field.kind,
      profileFieldId: row.profileValue!.fieldId,
      profileValueId: row.profileValueId!,
    }));

    const suggestions: MemberInfoSheet['suggestions'] = {};
    for (const field of fields) {
      // Trường Tệp: chỉ gợi ý tệp hợp định dạng, dung lượng
      const usableFields =
        field.kind === 'file'
          ? profileFields.map((profileField) => ({
              ...profileField,
              values: profileField.values.filter((value) => value.file && !infoFileError(fileRuleOf(field), { name: value.file.name, size: value.file.sizeBytes })),
            }))
          : profileFields;
      const suggestion = suggestInfoValue(field, usableFields, otherLinks);
      if (suggestion) suggestions[field.id] = suggestion;
    }
    return suggestions;
  }
}
