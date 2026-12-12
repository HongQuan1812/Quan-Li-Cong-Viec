/* Đọc việc từ database và đổi sang dạng hợp đồng API (TaskSummary, TaskDetail). Dùng chung cho đọc danh sách, trang việc, sau khi thêm / đổi việc. */
import type { RichTextDoc, Tag, TaskDetail, TaskSignupMark, TaskSignupPeople, TaskSummary, TeamAccess } from '@qlcv/shared';
import { TaskRepeatSchema, canApproveTask, canSeeTask, canSources, canViewMembers, effectivePermissions, sourceTypeOf } from '@qlcv/shared';
import type { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { sourceFileOf } from '../files/files.service';
import type { Prisma } from '../generated/prisma/client';
import { personalTeamId } from '../teams/personal-team';

/** Người, gọn: id và họ tên. */
const PERSON_SELECT = { select: { id: true, name: true } } as const;

/** Tag gắn cho việc (mọi lớp: tag của nhóm, tag cá nhân của mọi người; toTaskSummary chỉ lấy lớp người đang xem thấy). */
const TASK_TAGS_SELECT = { select: { tag: { select: { id: true, name: true, teamId: true, createdAt: true } } } } as const;

/** Những người đã rời ở một lần giao lại, theo thứ tự rời. */
const GONE_SELECT = { select: { user: PERSON_SELECT, role: true }, orderBy: { position: 'asc' } } as const;

/** Thứ tự các nguồn của việc: nguồn gắn đầu tiên trước (nguồn đó hiện ở dòng việc). */
const TASK_SOURCE_ORDER = [{ linkedAt: 'asc' }, { sourceId: 'asc' }] as const;

/**
 * Các bảng đọc kèm việc: nhóm, người thêm, người duyệt, người theo dõi, người thực hiện theo thứ tự lúc giao,
 * tag của nhóm và tag cá nhân mọi người đã gắn (toTaskSummary chỉ lấy của người đang xem), lần giao lại đang chờ,
 * lượt đăng kí, người đã đọc (việc cho tự đăng kí), sớm nhất trước; tổ hợp, tệp riêng, nguồn gắn đầu tiên (dòng nguồn ở dòng việc).
 */
export const TASK_INCLUDE = {
  team: { select: { id: true, name: true, personal: true } },
  createdBy: PERSON_SELECT,
  approvedBy: PERSON_SELECT,
  follower: PERSON_SELECT,
  doers: { include: { user: PERSON_SELECT }, orderBy: { position: 'asc' } },
  tags: TASK_TAGS_SELECT,
  regives: { where: { doneAt: null }, select: { id: true, at: true, gone: GONE_SELECT } },
  registrations: { select: { user: PERSON_SELECT, at: true }, orderBy: [{ at: 'asc' }, { userId: 'asc' }] },
  reads: { select: { user: PERSON_SELECT, at: true }, orderBy: [{ at: 'asc' }, { userId: 'asc' }] },
  sources: { select: { source: { select: { title: true, type: true } } }, orderBy: [...TASK_SOURCE_ORDER], take: 1 },
  group: { select: { title: true } },
  file: { select: { name: true } },
} satisfies Prisma.TaskInclude;

export type TaskRow = Prisma.TaskGetPayload<{ include: typeof TASK_INCLUDE }>;

/** Trang việc đọc thêm Lịch sử, báo cáo tiến độ, mọi nguồn kèm tệp gốc (danh sách không cần): cũ nhất trước, cùng lúc thì theo thứ tự ghi; thành viên nhóm theo thứ tự vào (mục Đăng kí: ai chưa đọc). */
export const TASK_DETAIL_INCLUDE = {
  ...TASK_INCLUDE,
  team: { select: { id: true, name: true, personal: true, members: { select: { user: PERSON_SELECT }, orderBy: [{ joinedAt: 'asc' }, { userId: 'asc' }] } } },
  events: { include: { by: PERSON_SELECT, regive: { select: { gone: GONE_SELECT } } }, orderBy: [{ at: 'asc' }, { id: 'asc' }] },
  reports: { include: { by: PERSON_SELECT, files: { orderBy: { position: 'asc' }, select: { file: true } } }, orderBy: [{ at: 'asc' }, { id: 'asc' }] },
  sources: {
    select: { source: { select: { id: true, title: true, type: true, issuer: true, date: true, file: true } } },
    orderBy: [...TASK_SOURCE_ORDER],
  },
  group: { select: { id: true, title: true, _count: { select: { items: true } }, files: { orderBy: { position: 'asc' }, select: { file: true } } } },
  file: true,
} satisfies Prisma.TaskInclude;

export type TaskDetailRow = Prisma.TaskGetPayload<{ include: typeof TASK_DETAIL_INCLUDE }>;

/** Đọc thành viên kèm nhóm (số người có vai trò mang quyền Quản lí nhóm), vai trò: đủ để dựng quyền (teamAccessOfMember). */
export const MEMBER_ACCESS_INCLUDE = {
  role: true,
  team: { include: { _count: { select: { members: { where: { role: { permissions: { has: 'manage' } } } } } } } },
} satisfies Prisma.MemberInclude;

/** Một thành viên kèm nhóm, vai trò: đủ để dựng quyền của người đó ở nhóm. */
export interface MemberWithRole {
  team: { ownerId: string | null; personal: boolean; _count: { members: number } };
  role: { permissions: TeamAccess['permissions'] };
}

/**
 * Quyền của một người ở nhóm, kể cả nhóm cá nhân. Chủ nhóm tạm có Quản lí nhóm khi nhóm không còn người quản lí (effectivePermissions).
 * @param member  dòng thành viên kèm nhóm, vai trò
 * @param userId  id người đó
 * @returns       quyền ở nhóm
 */
export function teamAccessOfMember(member: MemberWithRole, userId: string): TeamAccess {
  const isOwner = member.team.ownerId === userId;
  return { isOwner, personal: member.team.personal, permissions: effectivePermissions(member.role.permissions, isOwner, member.team._count.members) };
}

/**
 * Đọc một việc người xem thấy được (kèm lịch sử, báo cáo, nguồn), kèm quyền của người đó ở nhóm của việc.
 * Dùng ở trang việc, các thao tác trên việc (TasksService.findVisibleTask) và quyền xem tệp đính kèm báo cáo (FilesController).
 * @param prisma  đọc việc, thành viên
 * @param taskId  id việc
 * @param userId  người xem
 * @returns       dòng việc, quyền ở nhóm; việc không có, không ở nhóm của việc, không thấy được: null
 */
export async function visibleTaskOf(prisma: PrismaService, taskId: number, userId: string): Promise<{ row: TaskDetailRow; access: TeamAccess } | null> {
  const row = await prisma.task.findUnique({ where: { id: taskId }, include: TASK_DETAIL_INCLUDE });
  const member = row && (await prisma.member.findUnique({ where: { teamId_userId: { teamId: row.teamId, userId } }, include: MEMBER_ACCESS_INCLUDE }));
  if (!row || !member) return null;
  const access = teamAccessOfMember(member, userId);
  return canSeeTask(access, toTaskSummary(row, access, userId), userId) ? { row, access } : null;
}

/**
 * Đổi thời điểm sang giờ Việt Nam; không có thì null.
 * @param moment  thời điểm trong database
 * @returns       'YYYY-MM-DDTHH:mm' hoặc null
 */
const vietnamTimeOrNull = (moment: Date | null) => (moment ? toVietnamTime(moment) : null);

/**
 * Lần giao lại đang chờ của việc: chỉ có khi việc còn Chờ duyệt (mỗi việc nhiều nhất một lần đang chờ).
 * @param row  dòng việc kèm các bảng của TASK_INCLUDE
 * @returns    lần giao lại đang chờ, hoặc undefined
 */
export const pendingRegiveOf = (row: TaskRow) => (row.status === 'proposed' ? row.regives[0] : undefined);

/**
 * Tình trạng của một người ở việc cho tự đăng kí: đã đăng kí, đã đọc (hủy đăng kí cũng là đã đọc).
 * @param row     dòng việc kèm lượt đăng kí, người đã đọc
 * @param userId  id người đó
 * @returns       'registered' · 'read' · null
 */
const signupMarkOf = (row: TaskRow, userId: string): TaskSignupMark | null =>
  row.registrations.some((registration) => registration.user.id === userId) ? 'registered' : row.reads.some((read) => read.user.id === userId) ? 'read' : null;

/**
 * Việc theo TaskSummarySchema.
 * @param row     dòng việc kèm các bảng của TASK_INCLUDE
 * @param access  quyền của người đang xem ở nhóm của việc
 * @param userId  người đang xem (nhóm công việc của tôi)
 * @returns       việc ở danh sách
 */
/**
 * Các tag của việc thuộc danh sách tag của một nhóm, theo thứ tự tạo tag.
 * @param row     việc
 * @param teamId  nhóm giữ danh sách tag
 * @returns       các tag
 */
function tagsOfTeam(row: TaskRow, teamId: string): Tag[] {
  return row.tags
    .map((link) => link.tag)
    .filter((tag) => tag.teamId === teamId)
    .sort((first, second) => first.createdAt.getTime() - second.createdAt.getTime() || first.id.localeCompare(second.id))
    .map(({ id, name }) => ({ id, name }));
}

export function toTaskSummary(row: TaskRow, access: TeamAccess, userId: string): TaskSummary {
  const pendingRegive = pendingRegiveOf(row);
  return {
    id: row.id,
    // Trang việc đọc thêm thành viên nhóm: không gửi kèm
    team: { id: row.team.id, name: row.team.name, personal: row.team.personal },
    title: row.title,
    status: row.status,
    due: vietnamTimeOrNull(row.due),
    start: vietnamTimeOrNull(row.start),
    end: vietnamTimeOrNull(row.end),
    allDay: row.allDay,
    repeat: TaskRepeatSchema.nullable().parse(row.repeat),
    need: row.need,
    closeAt: vietnamTimeOrNull(row.closeAt),
    doneAt: vietnamTimeOrNull(row.doneAt),
    createdAt: toVietnamTime(row.createdAt),
    ai: row.ai,
    createdBy: row.createdBy,
    follower: row.follower,
    followerAcceptedAt: vietnamTimeOrNull(row.followerAcceptedAt),
    doers: row.doers.map((doer) => ({ user: doer.user, acceptedAt: vietnamTimeOrNull(doer.acceptedAt), finishedAt: vietnamTimeOrNull(doer.finishedAt) })),
    canApprove: canApproveTask(access),
    // Tag của nhóm: tag của nhóm của việc · tag cá nhân: tag của nhóm cá nhân người đang xem (việc cá nhân của mình: trùng nhau)
    tags: tagsOfTeam(row, row.teamId),
    myTags: tagsOfTeam(row, personalTeamId(userId)),
    regive: pendingRegive ? { at: toVietnamTime(pendingRegive.at), gone: pendingRegive.gone } : null,
    signupCount: row.registrations.length,
    mySignup: signupMarkOf(row, userId),
    origin: row.group
      ? { kind: 'group', title: row.group.title }
      : row.file
        ? { kind: 'file', title: row.file.name, type: sourceTypeOf(row.file.name) ?? 'text' }
        : row.sources[0]
          ? { kind: 'source', title: row.sources[0].source.title, type: row.sources[0].source.type }
          : null,
  };
}

/**
 * Mục Đăng kí ở trang việc (regSection của bản mẫu): việc cho tự đăng kí đã mở, kể cả đã chốt người (kèm lí do được xếp); người có quyền Xem thành viên thấy thêm ai đã đọc, ai chưa đọc.
 * @param row     dòng việc kèm các bảng của TASK_DETAIL_INCLUDE
 * @param access  quyền của người đang xem ở nhóm của việc
 * @returns       theo TaskSignupPeopleSchema; việc giao cho người, việc Chờ duyệt: null
 */
function signupPeopleOf(row: TaskDetailRow, access: TeamAccess): TaskSignupPeople | null {
  if (row.need === null || row.status === 'proposed') return null;
  const entry = ({ user, at }: { user: { id: string; name: string }; at: Date }) => ({ user, at: toVietnamTime(at) });
  const registered = new Set(row.registrations.map((registration) => registration.user.id));
  const readers = new Set(row.reads.map((read) => read.user.id));
  const seesMembers = canViewMembers(access);
  return {
    // Lí do được xếp: người đó là người thực hiện nhờ Chốt người
    registrations: row.registrations.map((registration) => ({
      ...entry(registration),
      reason: row.doers.find((doer) => doer.user.id === registration.user.id)?.arrangedReason ?? null,
    })),
    reads: seesMembers ? row.reads.filter((read) => !registered.has(read.user.id)).map(entry) : null,
    // Chưa đọc: thành viên chưa đăng kí, chưa đọc, trừ người mở đăng kí
    unread: seesMembers
      ? row.team.members.map((member) => member.user).filter((user) => user.id !== row.createdById && !registered.has(user.id) && !readers.has(user.id))
      : null,
  };
}

/**
 * Việc theo TaskDetailSchema (trang việc).
 * @param row     dòng việc kèm các bảng của TASK_DETAIL_INCLUDE
 * @param access  quyền của người đang xem ở nhóm của việc
 * @param userId  người đang xem
 * @returns       việc kèm nội dung, người duyệt, lịch sử, báo cáo tiến độ
 */
export function toTaskDetail(row: TaskDetailRow, access: TeamAccess, userId: string): TaskDetail {
  return {
    ...toTaskSummary(row, access, userId),
    // Nội dung đã kiểm bằng RichTextDocSchema lúc lưu
    content: row.content as unknown as RichTextDoc,
    approvedBy: row.approvedBy,
    approvedAt: vietnamTimeOrNull(row.approvedAt),
    assignedAt: vietnamTimeOrNull(row.assignedAt),
    history: row.events.map((event) => ({ kind: event.kind, by: event.by, at: toVietnamTime(event.at), gone: event.regive?.gone ?? [] })),
    // Nội dung báo cáo đã kiểm bằng RichTextDocSchema lúc lưu
    reports: row.reports.map((report) => ({
      id: report.id,
      by: report.by,
      at: toVietnamTime(report.at),
      content: report.content as unknown as RichTextDoc,
      files: report.files.map(({ file }) => sourceFileOf(file)),
    })),
    signupPeople: signupPeopleOf(row, access),
    // Nguồn của việc luôn dùng được ở nhóm của việc (của nhóm, hoặc chia sẻ cho nhóm): mở được trang nguồn khi có quyền xem nguồn ở nhóm đó
    sources: row.sources.map(({ source }) => ({
      id: source.id,
      title: source.title,
      type: source.type,
      issuer: source.issuer,
      date: toVietnamTime(source.date),
      file: sourceFileOf(source.file),
      viewable: canSources(access),
    })),
    // Tổ hợp của việc: dùng được ở nhóm của việc như nguồn
    group: row.group && {
      id: row.group.id,
      title: row.group.title,
      sourceCount: row.group._count.items,
      files: row.group.files.map(({ file }) => sourceFileOf(file)),
      viewable: canSources(access),
    },
    // Tệp riêng của việc: ai xem được việc cũng mở được
    file: row.file && sourceFileOf(row.file),
  };
}
