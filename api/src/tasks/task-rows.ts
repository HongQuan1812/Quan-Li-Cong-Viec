/* Đọc việc từ database và đổi sang dạng hợp đồng API (TaskSummary, TaskDetail). Dùng chung cho đọc danh sách, trang việc, sau khi thêm / đổi việc. */
import type { RichTextDoc, TaskDetail, TaskSummary, TeamAccess } from '@qlcv/shared';
import { TaskRepeatSchema, canApproveTask } from '@qlcv/shared';
import { toVietnamTime } from '../common/vietnam-time';
import type { Prisma } from '../generated/prisma/client';

/** Người, gọn: id và họ tên. */
const PERSON_SELECT = { select: { id: true, name: true } } as const;

/** Các bảng đọc kèm việc: nhóm, người thêm, người duyệt, người theo dõi, người thực hiện theo thứ tự lúc giao. */
export const TASK_INCLUDE = {
  team: { select: { id: true, name: true, personal: true } },
  createdBy: PERSON_SELECT,
  approvedBy: PERSON_SELECT,
  follower: PERSON_SELECT,
  doers: { include: { user: PERSON_SELECT }, orderBy: { position: 'asc' } },
} satisfies Prisma.TaskInclude;

export type TaskRow = Prisma.TaskGetPayload<{ include: typeof TASK_INCLUDE }>;

/** Trang việc đọc thêm Lịch sử, báo cáo tiến độ (danh sách không cần): cũ nhất trước, cùng lúc thì theo thứ tự ghi. */
export const TASK_DETAIL_INCLUDE = {
  ...TASK_INCLUDE,
  events: { include: { by: PERSON_SELECT }, orderBy: [{ at: 'asc' }, { id: 'asc' }] },
  reports: { include: { by: PERSON_SELECT }, orderBy: [{ at: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.TaskInclude;

export type TaskDetailRow = Prisma.TaskGetPayload<{ include: typeof TASK_DETAIL_INCLUDE }>;

/** Một thành viên kèm nhóm, vai trò: đủ để dựng quyền của người đó ở nhóm. */
export interface MemberWithRole {
  team: { ownerId: string; personal: boolean };
  role: { permissions: TeamAccess['permissions'] };
}

/**
 * Quyền của một người ở nhóm, kể cả nhóm cá nhân (TeamAccessGuard không nhận nhóm cá nhân).
 * @param member  dòng thành viên kèm nhóm, vai trò
 * @param userId  id người đó
 * @returns       quyền ở nhóm
 */
export function teamAccessOfMember(member: MemberWithRole, userId: string): TeamAccess {
  return { isOwner: member.team.ownerId === userId, personal: member.team.personal, permissions: member.role.permissions };
}

/**
 * Đổi thời điểm sang giờ Việt Nam; không có thì null.
 * @param moment  thời điểm trong database
 * @returns       'YYYY-MM-DDTHH:mm' hoặc null
 */
const vietnamTimeOrNull = (moment: Date | null) => (moment ? toVietnamTime(moment) : null);

/**
 * Việc theo TaskSummarySchema.
 * @param row     dòng việc kèm các bảng của TASK_INCLUDE
 * @param access  quyền của người đang xem ở nhóm của việc
 * @returns       việc ở danh sách
 */
export function toTaskSummary(row: TaskRow, access: TeamAccess): TaskSummary {
  return {
    id: row.id,
    team: row.team,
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
  };
}

/**
 * Việc theo TaskDetailSchema (trang việc).
 * @param row     dòng việc kèm các bảng của TASK_DETAIL_INCLUDE
 * @param access  quyền của người đang xem ở nhóm của việc
 * @returns       việc kèm nội dung, người duyệt, lịch sử, báo cáo tiến độ
 */
export function toTaskDetail(row: TaskDetailRow, access: TeamAccess): TaskDetail {
  return {
    ...toTaskSummary(row, access),
    // Nội dung đã kiểm bằng RichTextDocSchema lúc lưu
    content: row.content as unknown as RichTextDoc,
    approvedBy: row.approvedBy,
    approvedAt: vietnamTimeOrNull(row.approvedAt),
    assignedAt: vietnamTimeOrNull(row.assignedAt),
    history: row.events.map((event) => ({ kind: event.kind, by: event.by, at: toVietnamTime(event.at) })),
    // Nội dung báo cáo đã kiểm bằng RichTextDocSchema lúc lưu
    reports: row.reports.map((report) => ({ id: report.id, by: report.by, at: toVietnamTime(report.at), content: report.content as unknown as RichTextDoc })),
  };
}
