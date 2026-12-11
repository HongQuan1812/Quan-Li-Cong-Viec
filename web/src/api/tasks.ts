/* Hook gọi API Công việc: việc của nhóm (thẻ Phân công), Việc của tôi, Công việc gắn nguồn này, Công việc của tổ hợp (từng nhóm của danh sách, số việc, thống kê), trang việc, người chọn được khi giao, thêm việc,
   khung Phân công của việc Chờ duyệt (lưu, Duyệt và giao), tiếp nhận, báo xong, xác nhận hoàn thành, sửa, đổi người, xóa, báo cáo tiến độ,
   đăng kí / hủy đăng kí / Đã đọc việc đang mở đăng kí, Chốt người (hộp Chốt người, giao các việc đã chốt).
   Thêm / đổi việc xong thì tải lại mọi dữ liệu việc (danh sách ở mọi trang, trang việc) và dữ liệu nguồn (số việc, trạng thái trích việc, Lịch sử của nguồn); xóa thì không tải lại trang của việc vừa xóa;
   báo cáo tiến độ không đổi danh sách nên chỉ thay trang việc bằng việc máy chủ trả về. */
import { keepPreviousData, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  acceptTaskPath,
  approveTaskPath,
  completeTaskPath,
  finishTaskPath,
  linkedTasksPaths,
  taskAssigneesPath,
  taskPath,
  taskPeoplePath,
  taskPlanPath,
  taskReadPath,
  taskRegistrationPath,
  taskReportsPath,
  TASK_FORM_PARTS,
  TASK_REPORT_FORM_PARTS,
  TASK_LIST_GROUP_PARAM,
  teamTaskCountsPath,
  teamTaskStatsPath,
  teamTaskCalendarPath,
  teamTaskArrangePath,
  teamTasksPath,
  type ArrangeTasksRequest,
  type ArrangeTasksResponse,
  type TaskArrangeResponse,
  type AddTaskReportRequest,
  type CreateTaskRequest,
  type TaskAcceptRole,
  type CreateTaskResponse,
  type EditTaskRequest,
  type TaskAssigneesResponse,
  type TaskDetail,
  type ListFilterGroup,
  type TaskGroupCountsResponse,
  type TaskListGroup,
  type TaskStatsResponse,
  type TaskCalendarRange,
  type TaskCalendarResponse,
  type TaskPageResponse,
  type TaskPeople,
  type TaskPlan,
  type TaskSummary,
  type TaskLink,
} from '@qlcv/shared';
import { apiFetch, multipartBody } from './client';
import { listPath, toListPage, type ListSource } from './lists';
import { SOURCES_KEY } from './sources';

/** Khóa lưu tạm mọi dữ liệu việc trong TanStack Query. */
export const TASKS_KEY = ['tasks'] as const;

/** Nhóm công việc của trang nào: của một nhóm (thẻ Phân công) · của tôi (Việc của tôi). */
export type WorkGroupScope = { teamId: string } | 'mine';

/** Danh sách việc nào: việc của một nhóm (thẻ Phân công) · Việc của tôi (gom mọi nhóm của mình, kèm việc cá nhân) · Công việc gắn nguồn này (trang nguồn) · Công việc của tổ hợp (trang tổ hợp). */
export type TaskListScope = WorkGroupScope | TaskLink;

/**
 * Nhóm của danh sách việc: thẻ Phân công của nhóm nào; Việc của tôi, Công việc gắn nguồn này (gom nhiều nhóm, cột như Việc của tôi): null.
 * @param scope  danh sách nào
 * @returns      id nhóm hoặc null
 */
export const scopeTeamId = (scope: TaskListScope) => (typeof scope === 'object' && 'teamId' in scope ? scope.teamId : null);

/**
 * Tên riêng của một danh sách việc (giữ nguồn trang, tên ô chọn cách xem).
 * @param scope  danh sách nào
 * @returns      vd 'mine', 'team:t1', 'source:s1', 'group:g1'
 */
export const scopeKeyOf = (scope: TaskListScope) =>
  scope === 'mine' ? scope : 'teamId' in scope ? `team:${scope.teamId}` : 'groupId' in scope ? `group:${scope.groupId}` : `source:${scope.sourceId}`;

/**
 * Tải lại mọi dữ liệu việc và dữ liệu nguồn (số việc, trạng thái trích việc, Lịch sử của nguồn tính theo việc).
 * @param queryClient  lưu tạm TanStack Query
 * @returns            chờ tải xong
 */
export const invalidateTaskData = (queryClient: QueryClient) =>
  Promise.all([queryClient.invalidateQueries({ queryKey: TASKS_KEY }), queryClient.invalidateQueries({ queryKey: SOURCES_KEY })]);

/**
 * Khóa lưu tạm, đường dẫn API của một danh sách việc.
 * @param scope  danh sách nào
 * @returns      khóa gốc; đường dẫn một trang; đường dẫn số việc từng nhóm; đường dẫn thống kê; đường dẫn cách xem Lịch
 */
function taskListApi(scope: TaskListScope) {
  if (typeof scope === 'object' && !('teamId' in scope)) {
    const paths = linkedTasksPaths(scope);
    return { queryKey: [...TASKS_KEY, scopeKeyOf(scope)], listPath: paths.list, countsPath: paths.counts, statsPath: paths.stats, calendarPath: paths.calendar };
  }
  return scope === 'mine'
    ? {
        queryKey: [...TASKS_KEY, 'mine'],
        listPath: ENDPOINTS.tasks.myTasks,
        countsPath: ENDPOINTS.tasks.myTaskCounts,
        statsPath: ENDPOINTS.tasks.myTaskStats,
        calendarPath: ENDPOINTS.tasks.myTaskCalendar,
      }
    : {
        queryKey: [...TASKS_KEY, 'team', scope.teamId],
        listPath: teamTasksPath(scope.teamId),
        countsPath: teamTaskCountsPath(scope.teamId),
        statsPath: teamTaskStatsPath(scope.teamId),
        calendarPath: teamTaskCalendarPath(scope.teamId),
      };
}

/**
 * Nguồn các trang của một nhóm trong danh sách việc (Cần thực hiện, Quá hạn…), hỏi bằng tham số group ngoài bộ lọc của người dùng.
 * @param scope  danh sách nào
 * @param group  nhóm của danh sách
 * @returns      ListSource; dùng useMemo để giữ nguyên tham chiếu
 */
export function taskListSource(scope: TaskListScope, group: TaskListGroup): ListSource<TaskSummary> {
  const { queryKey, listPath: path } = taskListApi(scope);
  return {
    queryKey: [...queryKey, 'list', group],
    fetchPage: async (listQuery) => {
      const page = await apiFetch<TaskPageResponse>(`${listPath(path, listQuery)}&${TASK_LIST_GROUP_PARAM}=${group}`);
      return toListPage(page.tasks, page);
    },
  };
}

/**
 * Khóa gốc các trang của mọi nhóm trong một danh sách việc (nút ↻ của Danh sách công việc tải lại hết).
 * @param scope  danh sách nào
 * @returns      khóa TanStack Query
 */
export const taskListKey = (scope: TaskListScope) => [...taskListApi(scope).queryKey, 'list'];

/** Khóa cách xem Lịch của một danh sách việc (↻ tải lại). */
export const taskCalendarKey = (scope: TaskListScope) => [...taskListApi(scope).queryKey, 'calendar'];

/** Tìm, lọc của danh sách việc (không tính trang, sắp xếp). */
export interface TaskListCriteria {
  search: string;
  filters: ListFilterGroup;
}

/**
 * Số việc ở từng nhóm của một danh sách việc theo tìm, lọc, kèm lựa chọn lọc (người, nhóm) cho bảng Lọc.
 * @param scope     danh sách nào
 * @param criteria  tìm, lọc
 * @returns         kết quả useQuery; data = { counts, filterOptions }
 */
export function useTaskGroupCounts(scope: TaskListScope, criteria: TaskListCriteria) {
  const { queryKey, countsPath } = taskListApi(scope);
  return useQuery({
    queryKey: [...queryKey, 'counts', criteria],
    queryFn: () => apiFetch<TaskGroupCountsResponse>(listPath(countsPath, { page: 1, pageSize: 1, sort: [], ...criteria })),
    // Đổi tìm, lọc: giữ số cũ trong lúc chờ cho khỏi nháy
    placeholderData: keepPreviousData,
  });
}

/**
 * Cách xem Lịch của một danh sách việc: việc khớp tìm, lọc, chạm khoảng ngày đang xem.
 * @param scope     danh sách nào
 * @param criteria  tìm, lọc
 * @param range     khoảng ngày [from, to)
 * @returns         kết quả useQuery
 */
export function useTaskCalendar(scope: TaskListScope, criteria: TaskListCriteria, range: TaskCalendarRange) {
  const { calendarPath } = taskListApi(scope);
  return useQuery({
    queryKey: [...taskCalendarKey(scope), criteria, range],
    queryFn: () => apiFetch<TaskCalendarResponse>(`${listPath(calendarPath, { page: 1, pageSize: 1, sort: [], ...criteria })}&${new URLSearchParams(range)}`),
    // Đổi kì, tìm, lọc: giữ lịch cũ trong lúc chờ cho khỏi nháy
    placeholderData: keepPreviousData,
  });
}

/**
 * Thống kê của một danh sách việc (khung Theo trạng thái; Việc của tôi: thêm Theo nhóm): mọi việc mình thấy, không theo lọc.
 * @param scope  danh sách nào
 * @returns      kết quả useQuery
 */
export function useTaskStats(scope: TaskListScope) {
  const { queryKey, statsPath } = taskListApi(scope);
  return useQuery({ queryKey: [...queryKey, 'stats'], queryFn: () => apiFetch<TaskStatsResponse>(statsPath) });
}

/**
 * Một việc (trang việc).
 * @param taskId  id việc
 * @returns       kết quả useQuery; lỗi 404 khi không có hoặc không thấy được
 */
export function useTask(taskId: number) {
  return useQuery({ queryKey: taskQueryKey(taskId), queryFn: () => fetchTask(taskId) });
}

/**
 * Đọc trang một việc một lần (vd lấy id tệp riêng của việc vừa thêm để lưu đoạn trích nháp).
 * @param taskId  id việc
 * @returns       TaskDetail
 */
export const fetchTask = (taskId: number) => apiFetch<TaskDetail>(taskPath(taskId));

/**
 * Khóa lưu tạm của trang một việc.
 * @param taskId  id việc
 * @returns       khóa TanStack Query
 */
const taskQueryKey = (taskId: number) => [...TASKS_KEY, 'task', taskId] as const;

/**
 * Thêm báo cáo tiến độ (multipart: nội dung, tệp đính kèm): mutateAsync({ taskId, reportInput, files }) → việc kèm báo cáo vừa thêm.
 * @returns  kết quả useMutation
 */
export function useAddTaskReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, reportInput, files }: { taskId: number; reportInput: AddTaskReportRequest; files: readonly File[] }) =>
      apiFetch<TaskDetail>(taskReportsPath(taskId), {
        method: 'POST',
        body: multipartBody(TASK_REPORT_FORM_PARTS.report, reportInput, files.map((file) => [TASK_REPORT_FORM_PARTS.files, file] as const)),
      }),
    onSuccess: (task) => queryClient.setQueryData(taskQueryKey(task.id), task),
  });
}

/**
 * Người chọn được làm người theo dõi, người thực hiện (form Thêm và giao).
 * @param teamId   id nhóm
 * @param enabled  chỉ hỏi khi form có ô người
 * @returns        kết quả useQuery; data = các thành viên theo thứ tự vào nhóm
 */
export function useTaskAssignees(teamId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...TASKS_KEY, 'assignees', teamId],
    queryFn: () => apiFetch<TaskAssigneesResponse>(taskAssigneesPath(teamId)),
    select: (response) => response.people,
    enabled,
  });
}

/**
 * Các việc chờ chốt người của nhóm, kèm người đề xuất (nút Chốt người, hộp Chốt người). Đổi việc nào cũng tải lại (khóa dưới TASKS_KEY).
 * @param teamId   id nhóm
 * @param enabled  chỉ hỏi khi có quyền Duyệt và giao việc
 * @returns        kết quả useQuery; data = các việc, ca sớm nhất trước
 */
export function useTaskArrangement(teamId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...TASKS_KEY, 'arrange', teamId],
    queryFn: () => apiFetch<TaskArrangeResponse>(teamTaskArrangePath(teamId)),
    select: (response) => response.tasks,
    enabled,
  });
}

/**
 * Duyệt và giao ở hộp Chốt người: mutateAsync({ teamId, arrangement }) → số việc đã giao.
 * @returns  kết quả useMutation
 */
export function useArrangeTasks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, arrangement }: { teamId: string; arrangement: ArrangeTasksRequest }) =>
      apiFetch<ArrangeTasksResponse>(teamTaskArrangePath(teamId), { method: 'POST', body: JSON.stringify(arrangement) }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Body thêm / sửa việc: có tệp riêng tải lên thì multipart (TASK_FORM_PARTS), không thì JSON.
 * @param taskInput  các ô của form
 * @param upload     tệp riêng tải lên; không có: null
 * @returns          body cho fetch
 */
const taskBody = (taskInput: CreateTaskRequest | EditTaskRequest, upload: File | null) =>
  upload ? multipartBody(TASK_FORM_PARTS.task, taskInput, [[TASK_FORM_PARTS.file, upload]]) : JSON.stringify(taskInput);

/**
 * Thêm việc: mutateAsync({ teamId, taskInput, upload }) → các việc vừa thêm (mỗi buổi một việc thì nhiều việc). teamId null = việc cá nhân (Việc của tôi).
 * upload: tệp riêng tải lên (thẻ Tệp riêng của ô Nguồn); không có: bỏ trống.
 * @returns  kết quả useMutation
 */
export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, taskInput, upload = null }: { teamId: string | null; taskInput: CreateTaskRequest; upload?: File | null }) =>
      apiFetch<CreateTaskResponse>(teamId ? teamTasksPath(teamId) : ENDPOINTS.tasks.personalTasks, { method: 'POST', body: taskBody(taskInput, upload) }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Lưu khung Phân công của việc Chờ duyệt: mutateAsync({ taskId, plan }) → việc sau khi lưu.
 * @returns  kết quả useMutation
 */
export function useSaveTaskPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, plan }: { taskId: number; plan: TaskPlan }) => apiFetch<TaskDetail>(taskPlanPath(taskId), { method: 'PUT', body: JSON.stringify(plan) }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Duyệt và giao: mutateAsync({ taskId, plan }) → việc sau khi duyệt (Đã giao / Đang mở đăng kí).
 * @returns  kết quả useMutation
 */
export function useApproveTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, plan }: { taskId: number; plan: TaskPlan }) => apiFetch<TaskDetail>(approveTaskPath(taskId), { method: 'POST', body: JSON.stringify(plan) }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Tiếp nhận phần của mình: mutateAsync({ taskId, role }) → việc sau khi tiếp nhận (đủ người thì Đang làm).
 * @returns  kết quả useMutation
 */
export function useAcceptTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, role }: { taskId: number; role: TaskAcceptRole }) => apiFetch<TaskDetail>(acceptTaskPath(taskId), { method: 'POST', body: JSON.stringify({ role }) }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Báo xong phần việc của mình: mutateAsync(taskId) → việc sau khi báo xong.
 * @returns  kết quả useMutation
 */
export function useFinishTask() {
  return useTaskStepMutation(finishTaskPath);
}

/**
 * Xác nhận hoàn thành (người theo dõi): mutateAsync(taskId) → việc đã Hoàn thành.
 * @returns  kết quả useMutation
 */
export function useCompleteTask() {
  return useTaskStepMutation(completeTaskPath);
}

/**
 * Một bước của việc không cần body (POST / DELETE đường dẫn của việc), xong thì tải lại mọi dữ liệu việc.
 * @param pathOf  đường dẫn API theo id việc
 * @param method  POST (mặc định) · DELETE (hủy đăng kí)
 * @returns       kết quả useMutation, mutateAsync(taskId)
 */
function useTaskStepMutation(pathOf: (taskId: number) => string, method: 'POST' | 'DELETE' = 'POST') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: number) => apiFetch<TaskDetail>(pathOf(taskId), { method }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Đăng kí việc đang mở đăng kí: mutateAsync(taskId) → việc sau khi đăng kí.
 * @returns  kết quả useMutation
 */
export function useRegisterTask() {
  return useTaskStepMutation(taskRegistrationPath);
}

/**
 * Hủy đăng kí (vẫn tính là đã đọc): mutateAsync(taskId) → việc sau khi hủy.
 * @returns  kết quả useMutation
 */
export function useUnregisterTask() {
  return useTaskStepMutation(taskRegistrationPath, 'DELETE');
}

/**
 * Đã đọc việc đang mở đăng kí: mutateAsync(taskId) → việc sau khi ghi.
 * @returns  kết quả useMutation
 */
export function useMarkTaskRead() {
  return useTaskStepMutation(taskReadPath);
}

/**
 * Sửa việc (hộp Sửa công việc): mutateAsync({ taskId, taskInput, upload }) → việc sau khi sửa. upload: tệp riêng mới tải lên; không có: bỏ trống.
 * @returns  kết quả useMutation
 */
export function useEditTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, taskInput, upload = null }: { taskId: number; taskInput: EditTaskRequest; upload?: File | null }) =>
      apiFetch<TaskDetail>(taskPath(taskId), { method: 'PUT', body: taskBody(taskInput, upload) }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Đổi người của việc đã giao: mutateAsync({ taskId, people }) → việc sau khi đổi.
 * @returns  kết quả useMutation
 */
export function useReassignTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, people }: { taskId: number; people: TaskPeople }) => apiFetch<TaskDetail>(taskPeoplePath(taskId), { method: 'PUT', body: JSON.stringify(people) }),
    onSuccess: () => invalidateTaskData(queryClient),
  });
}

/**
 * Xóa việc: mutateAsync(taskId). Tải lại danh sách; trang của việc vừa xóa giữ dữ liệu cũ tới khi rời trang (tải lại thì 404).
 * @returns  kết quả useMutation
 */
export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: number) => apiFetch<void>(taskPath(taskId), { method: 'DELETE' }),
    onSuccess: (_, taskId) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: TASKS_KEY, predicate: (query) => !(query.queryKey[1] === 'task' && query.queryKey[2] === taskId) }),
        queryClient.invalidateQueries({ queryKey: SOURCES_KEY }),
      ]),
  });
}
