/* Hook gọi API Công việc: việc của nhóm (thẻ Phân công), Việc của tôi, trang việc, người chọn được khi giao, thêm việc,
   khung Phân công của việc Chờ duyệt (lưu, Duyệt và giao), tiếp nhận, báo xong, xác nhận hoàn thành, sửa, đổi người, xóa, báo cáo tiến độ.
   Thêm / đổi việc xong thì tải lại mọi dữ liệu việc (danh sách ở mọi trang, trang việc); xóa thì không tải lại trang của việc vừa xóa;
   báo cáo tiến độ không đổi danh sách nên chỉ thay trang việc bằng việc máy chủ trả về. */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  acceptTaskPath,
  approveTaskPath,
  completeTaskPath,
  finishTaskPath,
  taskAssigneesPath,
  taskPath,
  taskPeoplePath,
  taskPlanPath,
  taskReportsPath,
  teamTaskCountsPath,
  teamTasksPath,
  taskListFilters,
  type AddTaskReportRequest,
  type CreateTaskRequest,
  type TaskAcceptRole,
  type CreateTaskResponse,
  type EditTaskRequest,
  type TaskAssigneesResponse,
  type TaskDetail,
  type TaskGroupCountsResponse,
  type TaskPageResponse,
  type TaskPeople,
  type TaskPlan,
  type TaskSummary,
  type TaskWorkGroupFilter,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { listPath, toListPage, type ListSource } from './lists';

/** Khóa lưu tạm mọi dữ liệu việc trong TanStack Query. */
export const TASKS_KEY = ['tasks'] as const;

/** Danh sách việc nào: việc của một nhóm (thẻ Phân công) · Việc của tôi (gom mọi nhóm của mình, kèm việc cá nhân). */
export type TaskListScope = { teamId: string } | 'mine';

/**
 * Khóa lưu tạm, đường dẫn API của một danh sách việc.
 * @param scope  danh sách nào
 * @returns      khóa gốc; đường dẫn một trang; đường dẫn số việc từng nhóm
 */
function taskListApi(scope: TaskListScope) {
  return scope === 'mine'
    ? { queryKey: [...TASKS_KEY, 'mine'], listPath: ENDPOINTS.tasks.myTasks, countsPath: ENDPOINTS.tasks.myTaskCounts }
    : { queryKey: [...TASKS_KEY, 'team', scope.teamId], listPath: teamTasksPath(scope.teamId), countsPath: teamTaskCountsPath(scope.teamId) };
}

/**
 * Nguồn các trang của một danh sách việc (mới tạo lên trên); mỗi nhóm của danh sách là một bộ lọc (taskListFilters).
 * @param scope  danh sách nào
 * @returns      ListSource; dùng useMemo để giữ nguyên tham chiếu
 */
export function taskListSource(scope: TaskListScope): ListSource<TaskSummary> {
  const { queryKey, listPath: path } = taskListApi(scope);
  return {
    queryKey: [...queryKey, 'list'],
    fetchPage: async (listQuery) => {
      const page = await apiFetch<TaskPageResponse>(listPath(path, listQuery));
      return toListPage(page.tasks, page);
    },
  };
}

/**
 * Số việc ở từng nhóm của một danh sách việc, theo lọc nhóm công việc.
 * @param scope      danh sách nào
 * @param workGroup  lọc theo nhóm công việc (khung Theo nhóm công việc); không lọc: undefined
 * @returns          kết quả useQuery; data = số việc theo nhóm
 */
export function useTaskGroupCounts(scope: TaskListScope, workGroup: TaskWorkGroupFilter | undefined) {
  const { queryKey, countsPath } = taskListApi(scope);
  const filters = taskListFilters(workGroup);
  return useQuery({
    queryKey: [...queryKey, 'counts', filters],
    queryFn: () => apiFetch<TaskGroupCountsResponse>(listPath(countsPath, { page: 1, pageSize: 1, search: '', sort: [], filters })),
    select: (response) => response.counts,
    // Đổi lọc: giữ số cũ trong lúc chờ cho khỏi nháy
    placeholderData: keepPreviousData,
  });
}

/**
 * Một việc (trang việc).
 * @param taskId  id việc
 * @returns       kết quả useQuery; lỗi 404 khi không có hoặc không thấy được
 */
export function useTask(taskId: number) {
  return useQuery({ queryKey: taskQueryKey(taskId), queryFn: () => apiFetch<TaskDetail>(taskPath(taskId)) });
}

/**
 * Khóa lưu tạm của trang một việc.
 * @param taskId  id việc
 * @returns       khóa TanStack Query
 */
const taskQueryKey = (taskId: number) => [...TASKS_KEY, 'task', taskId] as const;

/**
 * Thêm báo cáo tiến độ: mutateAsync({ taskId, reportInput }) → việc kèm báo cáo vừa thêm.
 * @returns  kết quả useMutation
 */
export function useAddTaskReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, reportInput }: { taskId: number; reportInput: AddTaskReportRequest }) =>
      apiFetch<TaskDetail>(taskReportsPath(taskId), { method: 'POST', body: JSON.stringify(reportInput) }),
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
 * Thêm việc: mutateAsync({ teamId, taskInput }) → các việc vừa thêm (mỗi buổi một việc thì nhiều việc). teamId null = việc cá nhân (Việc của tôi).
 * @returns  kết quả useMutation
 */
export function useCreateTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ teamId, taskInput }: { teamId: string | null; taskInput: CreateTaskRequest }) =>
      apiFetch<CreateTaskResponse>(teamId ? teamTasksPath(teamId) : ENDPOINTS.tasks.personalTasks, { method: 'POST', body: JSON.stringify(taskInput) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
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
 * Một bước của việc không cần body (POST đường dẫn của việc), xong thì tải lại mọi dữ liệu việc.
 * @param pathOf  đường dẫn API theo id việc
 * @returns       kết quả useMutation, mutateAsync(taskId)
 */
function useTaskStepMutation(pathOf: (taskId: number) => string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: number) => apiFetch<TaskDetail>(pathOf(taskId), { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
  });
}

/**
 * Sửa việc (hộp Sửa công việc): mutateAsync({ taskId, taskInput }) → việc sau khi sửa.
 * @returns  kết quả useMutation
 */
export function useEditTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, taskInput }: { taskId: number; taskInput: EditTaskRequest }) => apiFetch<TaskDetail>(taskPath(taskId), { method: 'PUT', body: JSON.stringify(taskInput) }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: TASKS_KEY }),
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
    onSuccess: (_, taskId) => queryClient.invalidateQueries({ queryKey: TASKS_KEY, predicate: (query) => !(query.queryKey[1] === 'task' && query.queryKey[2] === taskId) }),
  });
}
