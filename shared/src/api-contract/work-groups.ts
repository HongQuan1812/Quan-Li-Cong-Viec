/* HỢP ĐỒNG nhóm API Nhóm công việc (docs 04, mục Nhóm công việc): gom các việc cùng một mảng để lọc.
   Nhóm công việc của nhóm: danh sách của nhóm, người có quyền Thêm việc tạo, đổi tên, xóa · nhóm công việc của tôi: danh sách của nhóm cá nhân, chỉ mình thấy.
   Danh sách trả kèm số việc mình thấy được ở từng nhóm công việc (khung Theo nhóm công việc). Gắn nhóm công việc của tôi cho một việc: TASK_ENDPOINTS.taskMyWorkGroup. */
import { z } from 'zod';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const WORK_GROUP_ENDPOINTS = {
  /** GET → WorkGroupListResponse: nhóm công việc của nhóm, kèm số việc mình thấy được (thẻ Phân công) ·
   *  POST WorkGroupRequest → WorkGroup (201): tạo (quyền Thêm việc) */
  teamWorkGroups: '/teams/:teamId/work-groups',
  /** PUT WorkGroupRequest → WorkGroup: đổi tên · DELETE → 204: xóa, các việc về Chưa có nhóm công việc (quyền Thêm việc) */
  teamWorkGroup: '/teams/:teamId/work-groups/:workGroupId',
  /** GET → WorkGroupListResponse: nhóm công việc của tôi, kèm số việc ở Việc của tôi · POST WorkGroupRequest → WorkGroup (201): tạo */
  myWorkGroups: '/work-groups/mine',
  /** PUT WorkGroupRequest → WorkGroup: đổi tên · DELETE → 204: xóa, bỏ luôn ở các việc đã gắn */
  myWorkGroup: '/work-groups/mine/:workGroupId',
} as const;

/**
 * Đường dẫn API nhóm công việc của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/work-groups'
 */
export function teamWorkGroupsPath(teamId: string): string {
  return WORK_GROUP_ENDPOINTS.teamWorkGroups.replace(':teamId', encodeURIComponent(teamId));
}

/**
 * Đường dẫn API một nhóm công việc của một nhóm.
 * @param teamId       id nhóm
 * @param workGroupId  id nhóm công việc
 * @returns            vd '/teams/t1/work-groups/t1-wg1'
 */
export function teamWorkGroupPath(teamId: string, workGroupId: string): string {
  return WORK_GROUP_ENDPOINTS.teamWorkGroup.replace(':teamId', encodeURIComponent(teamId)).replace(':workGroupId', encodeURIComponent(workGroupId));
}

/**
 * Đường dẫn API một nhóm công việc của tôi.
 * @param workGroupId  id nhóm công việc
 * @returns            vd '/work-groups/mine/wg-…'
 */
export function myWorkGroupPath(workGroupId: string): string {
  return WORK_GROUP_ENDPOINTS.myWorkGroup.replace(':workGroupId', encodeURIComponent(workGroupId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Số kí tự nhiều nhất của tên nhóm công việc. */
export const WORK_GROUP_NAME_MAX = 60;

/** Một nhóm công việc (nhãn cạnh tên việc, ô chọn). */
export const WorkGroupSchema = z.object({ id: z.string(), name: z.string() });
export type WorkGroup = z.infer<typeof WorkGroupSchema>;

/** Một dòng của khung Theo nhóm công việc: nhóm công việc kèm số việc. */
export const WorkGroupStatSchema = WorkGroupSchema.extend({ taskCount: z.number().int().min(0) });
export type WorkGroupStat = z.infer<typeof WorkGroupStatSchema>;

/** Trả về từ GET teamWorkGroups, myWorkGroups. */
export const WorkGroupListResponseSchema = z.object({
  /** theo thứ tự tạo (màu chấm theo thứ tự này) */
  workGroups: z.array(WorkGroupStatSchema),
  /** số việc chưa thuộc nhóm công việc nào (dòng Chưa có nhóm công việc) */
  noneCount: z.number().int().min(0),
  /** người đang xem tạo, đổi tên, xóa được (nhóm: quyền Thêm việc; của tôi: luôn được) */
  canEdit: z.boolean(),
});
export type WorkGroupListResponse = z.infer<typeof WorkGroupListResponseSchema>;

/** Body của POST tạo, PUT đổi tên. */
export const WorkGroupRequestSchema = z.object({ name: z.string() });
export type WorkGroupRequest = z.infer<typeof WorkGroupRequestSchema>;

/**
 * Tên nhóm công việc đã chuẩn hóa: bỏ khoảng trắng hai đầu, gộp khoảng trắng liền nhau.
 * @param name  tên gõ vào
 * @returns     vd 'Khảo  thí ' → 'Khảo thí'
 */
export function normalizeWorkGroupName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/**
 * Khóa so trùng tên nhóm công việc (không phân biệt hoa thường).
 * @param name  tên
 * @returns     tên chuẩn hóa, chữ thường
 */
export function workGroupNameKey(name: string): string {
  return normalizeWorkGroupName(name).toLowerCase();
}

/**
 * Kiểm tên nhóm công việc như máy chủ.
 * @param name       tên gõ vào
 * @param existing   các nhóm công việc đang có trong cùng danh sách
 * @param editingId  nhóm công việc đang đổi tên (bỏ qua chính nó); tạo mới: null
 * @returns          câu lỗi; đúng: undefined
 */
export function workGroupNameError(name: string, existing: readonly WorkGroup[], editingId: string | null): string | undefined {
  const normalized = normalizeWorkGroupName(name);
  if (!normalized) return WORK_GROUP_MESSAGES.nameRequired;
  if (normalized.length > WORK_GROUP_NAME_MAX) return WORK_GROUP_MESSAGES.nameTooLong;
  const key = workGroupNameKey(normalized);
  return existing.some((workGroup) => workGroup.id !== editingId && workGroupNameKey(workGroup.name) === key) ? WORK_GROUP_MESSAGES.nameTaken : undefined;
}

/* ---------- Câu thông báo ---------- */

export const WORK_GROUP_MESSAGES = {
  /** POST tạo (như bản mẫu) */
  created: (name: string) => `Đã tạo nhóm công việc “${name}”`,
  /** PUT đổi tên (như bản mẫu) */
  renamed: (name: string) => `Đã đổi tên nhóm công việc thành “${name}”`,
  /** DELETE (như bản mẫu): kèm số việc về Chưa có nhóm công việc */
  deleted: (name: string, taskCount: number) => `Đã xóa nhóm công việc “${name}”${taskCount ? `, ${taskCount} việc về “Chưa có nhóm công việc”` : ''}`,
  /** PUT nhóm công việc của tôi của một việc (như bản mẫu) */
  mineSet: (name: string) => `Đã xếp vào nhóm công việc “${name}” của bạn`,
  mineCleared: 'Đã bỏ khỏi nhóm công việc của bạn',
  nameRequired: 'Nhập tên nhóm công việc.',
  nameTooLong: `Tên nhóm công việc tối đa ${WORK_GROUP_NAME_MAX} kí tự.`,
  nameTaken: 'Đã có nhóm công việc tên này.',
  /** Tạo, đổi tên, xóa nhóm công việc của nhóm mà không có quyền Thêm việc (403) */
  editForbidden: 'Bạn cần quyền Thêm việc để tạo, đổi tên, xóa nhóm công việc.',
  /** Nhóm công việc không có, hoặc không thuộc danh sách đó (404) */
  404: 'Không có nhóm công việc này.',
  /** Chọn cho việc một nhóm công việc không thuộc nhóm của việc / không phải của mình (422) */
  notInList: 'Nhóm công việc đã chọn không còn, chọn lại nhé.',
  /** Body sai định dạng (422) */
  422: 'Thông tin nhóm công việc chưa hợp lệ.',
} as const;
