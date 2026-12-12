/* Luật quyền với công việc (docs 03, 04; permissions.js của bản mẫu): ai thấy việc nào, ai thêm, duyệt được.
   Máy chủ lọc danh sách, chặn trang việc theo các hàm này; giao diện ẩn / hiện nút theo cùng các hàm. */
import type { TaskAcceptRole } from '../aux-schema/tasks--status';
import { can, type TeamAccess } from './teams--permissions';
import { allTaskDoersFinished, isTaskCreator, isTaskDoer, isTaskFollower, type TaskRuleInput } from './tasks--status';

/** Thấy mọi việc của nhóm, kể cả Chờ duyệt (chỉ xem): quyền Xem mọi việc. */
export const canSeeAllTasks = (access: TeamAccess) => can(access, 'seeAll');

/** Thêm việc: quyền Thêm việc (nhóm cá nhân có đủ mọi quyền). */
export const canCreateTask = (access: TeamAccess) => can(access, 'create');

/** Duyệt và giao việc: quyền Duyệt và giao việc. */
export const canApproveTask = (access: TeamAccess) => can(access, 'approve');

/** Xem được danh sách người chọn làm người theo dõi, người thực hiện: thêm việc, hoặc duyệt (Duyệt và giao, Đổi người). */
export const canPickTaskPeople = (access: TeamAccess) => canCreateTask(access) || canApproveTask(access);

/** Tạo, đổi tên, xóa tag công việc của nhóm (canEditWgs của bản mẫu): quyền Thêm việc; nhóm cá nhân (tag cá nhân) có đủ mọi quyền nên luôn được. */
export const canEditTaskTags = (access: TeamAccess) => canCreateTask(access);

/**
 * Thêm việc thì việc vào đâu (docs 04, mục Thêm việc): nhóm cá nhân → mình làm, mình theo dõi, vào thẳng Đang làm ·
 * có quyền Duyệt và giao → chọn người, giao ngay · chỉ Thêm việc → Chờ duyệt, chọn trước người được (không bắt buộc), duyệt là giao cho họ.
 * @param access  quyền của người thêm ở nhóm
 * @returns       'personal' | 'assign' | 'propose'
 */
export function taskCreateMode(access: TeamAccess): 'personal' | 'assign' | 'propose' {
  if (access.personal) return 'personal';
  return canApproveTask(access) ? 'assign' : 'propose';
}

/**
 * Người này thấy và mở được việc không (canSee của bản mẫu); đã biết người đó ở nhóm của việc.
 * Xem mọi việc · việc đang mở đăng kí · mình thực hiện / theo dõi việc đã giao · việc Chờ duyệt mà mình duyệt được hoặc mình thêm.
 * @param access  quyền của người đó ở nhóm của việc
 * @param task    việc
 * @param userId  id người đó
 * @returns       true nếu thấy
 */
export function canSeeTask(access: TeamAccess, task: TaskRuleInput, userId: string): boolean {
  if (canSeeAllTasks(access) || task.status === 'signup') return true;
  return isMyTask(access, task, userId);
}

/**
 * Việc có thuộc Việc của tôi không (isMine của bản mẫu): mình thực hiện, theo dõi, hoặc việc Chờ duyệt mình duyệt được / mình thêm.
 * Người được chọn trước ở việc Chờ duyệt chưa thấy việc: duyệt mới là giao cho họ. Việc đang chờ giao lại (có người rời nhóm): người còn lại vẫn thấy.
 * Việc đang mở đăng kí: mọi việc ở nhóm mình (Việc của tôi là trang tổng hợp, không phải vào từng nhóm mới biết; docs 05).
 * @param access  quyền của người đó ở nhóm của việc
 * @param task    việc
 * @param userId  id người đó
 * @returns       true nếu thuộc
 */
export function isMyTask(access: TeamAccess, task: TaskRuleInput, userId: string): boolean {
  const involved = isTaskDoer(task, userId) || isTaskFollower(task, userId);
  if (task.status === 'proposed') return canApproveTask(access) || isTaskCreator(task, userId) || (task.regive !== null && involved);
  return involved || task.status === 'signup';
}

/**
 * Đổi được khung Phân công của việc không: việc còn Chờ duyệt (chưa chốt, kể cả việc về Chờ duyệt vì có người rời nhóm), người thêm việc hoặc người có quyền Duyệt và giao việc.
 * @param canApprove  người đó có quyền Duyệt và giao việc ở nhóm của việc (canApproveTask; giao diện: task.canApprove)
 * @param task        việc
 * @param userId      id người đó
 * @returns           true nếu đổi được
 */
export function canEditTaskPlan(canApprove: boolean, task: Pick<TaskRuleInput, 'status' | 'ai' | 'createdBy'>, userId: string): boolean {
  return task.status === 'proposed' && (canApprove || isTaskCreator(task, userId));
}

/**
 * Người này tiếp nhận được phần này không (nút Tiếp nhận ở đầu trang việc): việc Đã giao, người đó là người theo dõi / người thực hiện, chưa tiếp nhận.
 * @param task    việc
 * @param userId  id người đó
 * @param role    phần tiếp nhận: theo dõi / thực hiện
 * @returns       true nếu tiếp nhận được
 */
export function canAcceptTask(task: Pick<TaskRuleInput, 'status' | 'follower' | 'followerAcceptedAt' | 'doers'>, userId: string, role: TaskAcceptRole): boolean {
  if (task.status !== 'assigned') return false;
  if (role === 'follow') return isTaskFollower(task, userId) && !task.followerAcceptedAt;
  return task.doers.some((doer) => doer.user.id === userId && !doer.acceptedAt);
}

/**
 * Người này báo xong phần việc được không (nút Báo xong phần việc của tôi): việc Đang làm, người đó là người thực hiện, chưa báo xong.
 * @param task    việc
 * @param userId  id người đó
 * @returns       true nếu báo xong được
 */
export function canFinishTask(task: Pick<TaskRuleInput, 'status' | 'doers'>, userId: string): boolean {
  return task.status === 'doing' && task.doers.some((doer) => doer.user.id === userId && !doer.finishedAt);
}

/**
 * Nút Xác nhận hoàn thành có hiện cho người này không: việc Đang làm, người đó là người theo dõi (bấm được hay không: canCompleteTask).
 * @param task    việc
 * @param userId  id người đó
 * @returns       true nếu hiện nút
 */
export function showsCompleteTask(task: Pick<TaskRuleInput, 'status' | 'follower'>, userId: string): boolean {
  return task.status === 'doing' && isTaskFollower(task, userId);
}

/**
 * Người này xác nhận hoàn thành được không: nút hiện (showsCompleteTask) và mọi người thực hiện đã báo xong.
 * @param task    việc
 * @param userId  id người đó
 * @returns       true nếu xác nhận được
 */
export function canCompleteTask(task: Pick<TaskRuleInput, 'status' | 'follower' | 'doers'>, userId: string): boolean {
  return showsCompleteTask(task, userId) && allTaskDoersFinished(task);
}

/**
 * Người này vừa báo xong vừa xác nhận hoàn thành trong một lần được không (ô tích "Đánh dấu hoàn thành" ở danh sách):
 * báo xong được (canFinishTask), là người theo dõi, và là người thực hiện duy nhất chưa báo xong.
 * @param task    việc
 * @param userId  id người đó
 * @returns       true nếu được
 */
export function canFinishAndCompleteTask(task: Pick<TaskRuleInput, 'status' | 'follower' | 'doers'>, userId: string): boolean {
  return canFinishTask(task, userId) && isTaskFollower(task, userId) && task.doers.filter((doer) => !doer.finishedAt).length === 1;
}

/**
 * Người này sửa được việc không (nút Sửa ở đầu trang việc; canEditCites của bản mẫu): việc chưa Hoàn thành;
 * người có quyền Duyệt và giao việc hoặc người thêm việc. Người theo dõi, người thực hiện như nhau (chỉ khác vai trò trong việc): không sửa.
 * @param canApprove  người đó có quyền Duyệt và giao việc ở nhóm của việc (giao diện: task.canApprove)
 * @param task        việc
 * @param userId      id người đó
 * @returns           true nếu sửa được
 */
export function canEditTask(canApprove: boolean, task: Pick<TaskRuleInput, 'status' | 'ai' | 'createdBy'>, userId: string): boolean {
  return task.status !== 'done' && (canApprove || isTaskCreator(task, userId));
}

/**
 * Người này đổi được người theo dõi, người thực hiện của việc không (nút Đổi người; ô Phân công của hộp Sửa):
 * quyền Duyệt và giao việc, việc đã giao chưa xong (Đã giao, Đang làm). Việc Chờ duyệt đổi ở khung Dự kiến giao việc; việc mở đăng kí chốt người ở Lịch.
 * @param canApprove  người đó có quyền Duyệt và giao việc ở nhóm của việc
 * @param task        việc
 * @returns           true nếu đổi được
 */
export function canReassignTask(canApprove: boolean, task: Pick<TaskRuleInput, 'status'>): boolean {
  return canApprove && (task.status === 'assigned' || task.status === 'doing');
}

/**
 * Người này xóa được việc không (nút Xóa ở đầu trang việc): quyền Duyệt và giao việc, hoặc người thêm việc (việc AI đề xuất thì không có người thêm).
 * @param canApprove  người đó có quyền Duyệt và giao việc ở nhóm của việc
 * @param task        việc
 * @param userId      id người đó
 * @returns           true nếu xóa được
 */
export function canDeleteTask(canApprove: boolean, task: Pick<TaskRuleInput, 'ai' | 'createdBy'>, userId: string): boolean {
  return canApprove || isTaskCreator(task, userId);
}

/**
 * Mục Báo cáo tiến độ có hiện ở trang việc không (docs 04, mục Báo cáo tiến độ): việc đã giao (Đã giao, Đang làm, Hoàn thành), kể cả việc đang chờ giao lại;
 * Chờ duyệt, Đang mở đăng kí thì ẩn.
 * @param task  việc
 * @returns     true nếu hiện
 */
export function showsTaskReports(task: Pick<TaskRuleInput, 'status' | 'regive'>): boolean {
  return task.status === 'assigned' || task.status === 'doing' || task.status === 'done' || task.regive !== null;
}

/**
 * Người này thêm báo cáo tiến độ được không (nút Thêm báo cáo): việc Đã giao / Đang làm, người đó là người theo dõi hoặc người thực hiện.
 * @param task    việc
 * @param userId  id người đó
 * @returns       true nếu thêm được
 */
export function canReportTask(task: Pick<TaskRuleInput, 'status' | 'follower' | 'doers'>, userId: string): boolean {
  return (task.status === 'assigned' || task.status === 'doing') && (isTaskFollower(task, userId) || isTaskDoer(task, userId));
}

/**
 * Việc còn nhận đăng kí không (canRegister của bản mẫu; docs 05): việc đang mở đăng kí, chưa tới hạn đăng kí. Ai thấy việc là thành viên nhóm (canSeeTask).
 * @param task  việc
 * @param now   giờ Việt Nam hiện tại 'YYYY-MM-DDTHH:mm'
 * @returns     true nếu còn đăng kí / hủy đăng kí / ghi đã đọc được
 */
export function isTaskSignupOpen(task: Pick<TaskRuleInput, 'status'> & { closeAt: string | null }, now: string): boolean {
  return task.status === 'signup' && task.closeAt !== null && task.closeAt > now;
}

/**
 * Người đang xem đăng kí được không (nút Đăng kí): việc còn nhận đăng kí, mình chưa đăng kí (đã đọc vẫn đăng kí được).
 * @param task  việc (mySignup của người đang xem)
 * @param now   giờ Việt Nam hiện tại
 * @returns     true nếu đăng kí được
 */
export function canRegisterTask(task: Pick<TaskRuleInput, 'status' | 'mySignup'> & { closeAt: string | null }, now: string): boolean {
  return isTaskSignupOpen(task, now) && task.mySignup !== 'registered';
}

/**
 * Người đang xem hủy đăng kí được không (nút Hủy đăng kí, riêng với nút Đăng kí): việc còn nhận đăng kí, mình đã đăng kí.
 * @param task  việc (mySignup của người đang xem)
 * @param now   giờ Việt Nam hiện tại
 * @returns     true nếu hủy được
 */
export function canUnregisterTask(task: Pick<TaskRuleInput, 'status' | 'mySignup'> & { closeAt: string | null }, now: string): boolean {
  return isTaskSignupOpen(task, now) && task.mySignup === 'registered';
}

/**
 * Người đang xem mở trang việc thì ghi đã đọc không (docs 05): việc còn nhận đăng kí, mình chưa đăng kí, chưa đọc (đăng kí là đã đọc).
 * @param task  việc (mySignup của người đang xem)
 * @param now   giờ Việt Nam hiện tại
 * @returns     true nếu cần ghi
 */
export function canMarkTaskRead(task: Pick<TaskRuleInput, 'status' | 'mySignup'> & { closeAt: string | null }, now: string): boolean {
  return isTaskSignupOpen(task, now) && task.mySignup === null;
}
