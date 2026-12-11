/* Nhóm API Công việc: việc của nhóm (thẻ Phân công), Việc của tôi, trang việc, thêm việc, phân công của việc Chờ duyệt (lưu, Duyệt và giao), tiếp nhận,
   báo xong, xác nhận hoàn thành, sửa, đổi người, xóa, báo cáo tiến độ, nhóm công việc của tôi của một việc.
   GET /tasks/mine, /tasks/mine/counts khai báo trước GET /tasks/:taskId để không bị route có tham số bắt mất. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, UploadedFile as UploadedPart, UploadedFiles, UseInterceptors } from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  AcceptTaskRequestSchema,
  ArrangeTasksRequestSchema,
  ArrangeTasksResponseSchema,
  TaskArrangeResponseSchema,
  canApproveTask,
  type ArrangeTasksRequest,
  type ArrangeTasksResponse,
  type TaskArrangeResponse,
  AddTaskReportRequestSchema,
  SOURCE_FILE_MAX_MB,
  TASK_REPORT_FILES_MAX,
  TASK_FORM_PARTS,
  TASK_REPORT_FORM_PARTS,
  TASK_REPORT_MESSAGES,
  CreateTaskResponseSchema,
  CreateTaskRequestSchema,
  EditTaskRequestSchema,
  SetMyWorkGroupRequestSchema,
  WORK_GROUP_MESSAGES,
  TASK_ENDPOINTS,
  TASK_MESSAGES,
  TaskAssigneesResponseSchema,
  TaskDetailSchema,
  TaskPeopleSchema,
  TaskPlanSchema,
  COMMON_MESSAGES,
  TASK_LIST_GROUP_PARAM,
  TASK_LIST_QUERY_FIELDS,
  TaskGroupCountsResponseSchema,
  TaskStatsResponseSchema,
  TaskCalendarRangeSchema,
  TaskCalendarResponseSchema,
  type TaskCalendarRange,
  type TaskCalendarResponse,
  parseTaskListGroup,
  TaskPageResponseSchema,
  canCreateTask,
  canPickTaskPeople,
  type AcceptTaskRequest,
  type CreateTaskResponse,
  type SetMyWorkGroupRequest,
  type TaskPeople,
  type TaskPlan,
  type TaskAssigneesResponse,
  type TaskDetail,
  type TaskGroupCountsResponse,
  type TaskListGroup,
  type TaskStatsResponse,
  type TaskPageResponse,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { readListQuery } from '../common/list-page';
import { readJsonOrMultipart, readMultipartForm, type MulterFile } from '../common/multipart-form';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { CurrentTeam, RequireTeam, type TeamContext } from '../teams/team-access.guard';
import { TasksService } from './tasks.service';
import { WorkGroupsService } from './work-groups.service';
import { WorkflowService } from './workflow.service';

/** Kiểm body phân công (lưu, Duyệt và giao); các ô bắt buộc kiểm ở WorkflowService. */
const taskPlanBody = new ZodValidationPipe(TaskPlanSchema, TASK_MESSAGES[422]);

/** Kiểm body Chốt người; người được tích kiểm ở WorkflowService. */
const arrangeTasksBody = new ZodValidationPipe(ArrangeTasksRequestSchema, TASK_MESSAGES[422]);

/** Kiểm body đổi người. */
const taskPeopleBody = new ZodValidationPipe(TaskPeopleSchema, TASK_MESSAGES[422]);

/** Kiểm body tiếp nhận. */
const acceptTaskBody = new ZodValidationPipe(AcceptTaskRequestSchema, TASK_MESSAGES[422]);

/** Nhận tệp đính kèm báo cáo tới hơn cỡ tối đa một chút (tệp quá cỡ báo bằng câu của shared, 422), quá số tệp thêm một để báo bằng câu của shared. */
/** Tệp riêng tải lên khi thêm / sửa việc (multipart TASK_FORM_PARTS); body JSON không tệp vẫn nhận như cũ. Thân các ô kiểm như body JSON (sai định dạng thì 422). */
const taskFileInterceptor = FileInterceptor(TASK_FORM_PARTS.file, { limits: { fileSize: (SOURCE_FILE_MAX_MB + 1) * 1048576 } });

const reportFilesInterceptor = FilesInterceptor(TASK_REPORT_FORM_PARTS.files, TASK_REPORT_FILES_MAX + 1, { limits: { fileSize: (SOURCE_FILE_MAX_MB + 1) * 1048576 } });

/** Kiểm body nhóm công việc của tôi của một việc. */
const setMyWorkGroupBody = new ZodValidationPipe(SetMyWorkGroupRequestSchema, WORK_GROUP_MESSAGES[422]);

/**
 * Đọc id việc trên đường dẫn.
 * @param taskId  chữ trên đường dẫn
 * @returns       id việc
 * @throws        ApiException 404 không phải số nguyên dương
 */
export function parseTaskId(taskId: string): number {
  const id = Number(taskId);
  if (!Number.isInteger(id) || id <= 0) throw new ApiException(404, TASK_MESSAGES[404]);
  return id;
}

/**
 * Đọc tham số nhóm của danh sách (Cần thực hiện, Quá hạn…).
 * @param queryParams  tham số trên đường dẫn
 * @returns            nhóm; không có: undefined
 * @throws             ApiException 422 nhóm sai (COMMON_MESSAGES.listQuery)
 */
function readListGroup(queryParams: Readonly<Record<string, string | undefined>>): TaskListGroup | undefined {
  const group = parseTaskListGroup(queryParams[TASK_LIST_GROUP_PARAM]);
  if (group === null) throw new ApiException(422, COMMON_MESSAGES.listQuery);
  return group;
}

/**
 * Đọc khoảng ngày của cách xem Lịch.
 * @param queryParams  tham số trên đường dẫn
 * @returns            khoảng ngày
 * @throws             422 thiếu hoặc sai from, to
 */
function readCalendarRange(queryParams: Readonly<Record<string, string | undefined>>): TaskCalendarRange {
  const parsed = TaskCalendarRangeSchema.safeParse({ from: queryParams.from, to: queryParams.to });
  if (!parsed.success) throw new ApiException(422, COMMON_MESSAGES.listQuery);
  return parsed.data;
}

/** Danh sách việc trên Swagger. */

@ApiTags('tasks')
@Controller()
@RequireLogin()
export class TasksController {
  /**
   * @param tasksService       đọc việc
   * @param workflowService    thêm việc, đổi trạng thái
   * @param workGroupsService  nhóm công việc của tôi của một việc
   */
  constructor(
    private readonly tasksService: TasksService,
    private readonly workflowService: WorkflowService,
    private readonly workGroupsService: WorkGroupsService,
  ) {}

  /** @throws  404 không ở nhóm · 422 tham số trang sai */
  @Get(TASK_ENDPOINTS.teamTasks)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(TaskPageResponseSchema) })
  listTeamTasks(@CurrentTeam() { team, access }: TeamContext, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskPageResponse> {
    return this.tasksService.listTeamTasks(team.id, access, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readListGroup(queryParams));
  }

  /** @throws  404 không ở nhóm · 422 tham số lọc sai */
  @Get(TASK_ENDPOINTS.teamTaskCounts)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(TaskGroupCountsResponseSchema) })
  countTeamTasks(@CurrentTeam() { team, access }: TeamContext, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskGroupCountsResponse> {
    return this.tasksService.countTeamTasks(team.id, access, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS));
  }

  /** @throws  404 không ở nhóm · 422 tham số lọc, khoảng ngày sai */
  @Get(TASK_ENDPOINTS.teamTaskCalendar)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(TaskCalendarResponseSchema) })
  teamTaskCalendar(@CurrentTeam() { team, access }: TeamContext, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskCalendarResponse> {
    return this.tasksService.teamTaskCalendar(team.id, access, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readCalendarRange(queryParams));
  }

  /** @throws  404 không ở nhóm */
  @Get(TASK_ENDPOINTS.teamTaskStats)
  @RequireTeam()
  @ApiOkResponse({ schema: openApiSchemaOf(TaskStatsResponseSchema) })
  teamTaskStats(@CurrentTeam() { team, access }: TeamContext, @CurrentUser() user: User): Promise<TaskStatsResponse> {
    return this.tasksService.teamTaskStats(team.id, access, user.id);
  }

  /** @throws  404 không ở nhóm · 403 thiếu quyền Thêm việc, gắn nguồn / tệp riêng mà thiếu quyền xem nguồn · 422 ô sai, người được chọn không ở nhóm, tệp riêng sai */
  @Post(TASK_ENDPOINTS.teamTasks)
  @RequireTeam(canCreateTask, TASK_MESSAGES.createForbidden)
  @UseInterceptors(taskFileInterceptor)
  @ApiCreatedResponse({ schema: openApiSchemaOf(CreateTaskResponseSchema) })
  createTeamTask(
    @CurrentTeam() { team, access }: TeamContext,
    @CurrentUser() user: User,
    @Body() body: unknown,
    @UploadedPart() file: MulterFile | undefined,
  ): Promise<CreateTaskResponse> {
    const { input, upload } = readJsonOrMultipart(body, TASK_FORM_PARTS.task, file, CreateTaskRequestSchema, TASK_MESSAGES[422]);
    return this.workflowService.createTask(team.id, access, user.id, input, upload);
  }

  /** @throws  404 không ở nhóm · 403 thiếu quyền Duyệt và giao việc */
  @Get(TASK_ENDPOINTS.teamTaskArrange)
  @RequireTeam(canApproveTask, TASK_MESSAGES.arrangeForbidden)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskArrangeResponseSchema) })
  teamTaskArrange(@CurrentTeam() { team, access }: TeamContext, @CurrentUser() user: User): Promise<TaskArrangeResponse> {
    return this.workflowService.arrangePlan(team.id, access, user.id);
  }

  /** @throws  404 không ở nhóm · 403 thiếu quyền Duyệt và giao việc · 409 việc không còn chờ chốt · 422 người được tích sai */
  @Post(TASK_ENDPOINTS.teamTaskArrange)
  @HttpCode(200)
  @RequireTeam(canApproveTask, TASK_MESSAGES.arrangeForbidden)
  @ApiOkResponse({ schema: openApiSchemaOf(ArrangeTasksResponseSchema) })
  arrangeTeamTasks(@CurrentTeam() { team }: TeamContext, @CurrentUser() user: User, @Body(arrangeTasksBody) arrangeInput: ArrangeTasksRequest): Promise<ArrangeTasksResponse> {
    return this.workflowService.arrangeTasks(team.id, user.id, arrangeInput);
  }

  /** @throws  404 không ở nhóm · 403 không có quyền Thêm việc, Duyệt và giao việc */
  @Get(TASK_ENDPOINTS.assignees)
  @RequireTeam(canPickTaskPeople, TASK_MESSAGES.pickPeopleForbidden)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskAssigneesResponseSchema) })
  listAssignees(@CurrentTeam() { team }: TeamContext): Promise<TaskAssigneesResponse> {
    return this.tasksService.listAssignees(team.id);
  }

  /** @throws  422 tham số trang sai */
  @Get(TASK_ENDPOINTS.myTasks)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskPageResponseSchema) })
  listMyTasks(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskPageResponse> {
    return this.tasksService.listMyTasks(user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readListGroup(queryParams));
  }

  /** @throws  422 tham số lọc, khoảng ngày sai */
  @Get(TASK_ENDPOINTS.myTaskCalendar)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskCalendarResponseSchema) })
  myTaskCalendar(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskCalendarResponse> {
    return this.tasksService.myTaskCalendar(user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readCalendarRange(queryParams));
  }

  @Get(TASK_ENDPOINTS.myTaskStats)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskStatsResponseSchema) })
  myTaskStats(@CurrentUser() user: User): Promise<TaskStatsResponse> {
    return this.tasksService.myTaskStats(user.id);
  }

  /** @throws  422 tham số lọc sai */
  @Get(TASK_ENDPOINTS.myTaskCounts)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskGroupCountsResponseSchema) })
  countMyTasks(@CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskGroupCountsResponse> {
    return this.tasksService.countMyTasks(user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS));
  }

  /** @throws  404 không xem được nguồn · 422 tham số trang sai */
  @Get(TASK_ENDPOINTS.sourceTasks)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskPageResponseSchema) })
  listSourceTasks(@Param('sourceId') sourceId: string, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskPageResponse> {
    return this.tasksService.listLinkedTasks({ sourceId }, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readListGroup(queryParams));
  }

  /** @throws  404 không xem được nguồn · 422 tham số lọc, khoảng ngày sai */
  @Get(TASK_ENDPOINTS.sourceTaskCalendar)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskCalendarResponseSchema) })
  sourceTaskCalendar(@Param('sourceId') sourceId: string, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskCalendarResponse> {
    return this.tasksService.linkedTaskCalendar({ sourceId }, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readCalendarRange(queryParams));
  }

  /** @throws  404 không xem được nguồn */
  @Get(TASK_ENDPOINTS.sourceTaskStats)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskStatsResponseSchema) })
  sourceTaskStats(@Param('sourceId') sourceId: string, @CurrentUser() user: User): Promise<TaskStatsResponse> {
    return this.tasksService.linkedTaskStats({ sourceId }, user.id);
  }

  /** @throws  404 không xem được nguồn · 422 tham số lọc sai */
  @Get(TASK_ENDPOINTS.sourceTaskCounts)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskGroupCountsResponseSchema) })
  countSourceTasks(@Param('sourceId') sourceId: string, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskGroupCountsResponse> {
    return this.tasksService.countLinkedTasks({ sourceId }, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS));
  }

  /** @throws  404 không xem được tổ hợp · 422 tham số trang sai */
  @Get(TASK_ENDPOINTS.groupTasks)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskPageResponseSchema) })
  listGroupTasks(@Param('groupId') groupId: string, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskPageResponse> {
    return this.tasksService.listLinkedTasks({ groupId }, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readListGroup(queryParams));
  }

  /** @throws  404 không xem được tổ hợp · 422 tham số lọc, khoảng ngày sai */
  @Get(TASK_ENDPOINTS.groupTaskCalendar)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskCalendarResponseSchema) })
  groupTaskCalendar(@Param('groupId') groupId: string, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskCalendarResponse> {
    return this.tasksService.linkedTaskCalendar({ groupId }, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS), readCalendarRange(queryParams));
  }

  /** @throws  404 không xem được tổ hợp */
  @Get(TASK_ENDPOINTS.groupTaskStats)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskStatsResponseSchema) })
  groupTaskStats(@Param('groupId') groupId: string, @CurrentUser() user: User): Promise<TaskStatsResponse> {
    return this.tasksService.linkedTaskStats({ groupId }, user.id);
  }

  /** @throws  404 không xem được tổ hợp · 422 tham số lọc sai */
  @Get(TASK_ENDPOINTS.groupTaskCounts)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskGroupCountsResponseSchema) })
  countGroupTasks(@Param('groupId') groupId: string, @CurrentUser() user: User, @Query() queryParams: Record<string, string | undefined>): Promise<TaskGroupCountsResponse> {
    return this.tasksService.countLinkedTasks({ groupId }, user.id, readListQuery(queryParams, TASK_LIST_QUERY_FIELDS));
  }

  /** @throws  422 ô sai, tệp riêng sai */
  @Post(TASK_ENDPOINTS.personalTasks)
  @UseInterceptors(taskFileInterceptor)
  @ApiCreatedResponse({ schema: openApiSchemaOf(CreateTaskResponseSchema) })
  createPersonalTask(@CurrentUser() user: User, @Body() body: unknown, @UploadedPart() file: MulterFile | undefined): Promise<CreateTaskResponse> {
    const { input, upload } = readJsonOrMultipart(body, TASK_FORM_PARTS.task, file, CreateTaskRequestSchema, TASK_MESSAGES[422]);
    return this.workflowService.createPersonalTask(user.id, input, upload);
  }

  /** @throws  404 việc không có hoặc không thấy được */
  @Get(TASK_ENDPOINTS.task)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  getTask(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<TaskDetail> {
    return this.tasksService.getTask(parseTaskId(taskId), user.id);
  }

  /** @throws  404 không thấy việc · 403 không sửa được, có người mà không đổi người được · 422 ô sai, người không ở nhóm, tệp riêng sai */
  @Put(TASK_ENDPOINTS.task)
  @UseInterceptors(taskFileInterceptor)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  editTask(@Param('taskId') taskId: string, @CurrentUser() user: User, @Body() body: unknown, @UploadedPart() file: MulterFile | undefined): Promise<TaskDetail> {
    const { input, upload } = readJsonOrMultipart(body, TASK_FORM_PARTS.task, file, EditTaskRequestSchema, TASK_MESSAGES[422]);
    return this.workflowService.editTask(parseTaskId(taskId), user.id, input, upload);
  }

  /** @throws  404 không thấy việc · 403 không xóa được */
  @Delete(TASK_ENDPOINTS.task)
  @HttpCode(204)
  @ApiNoContentResponse()
  async deleteTask(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<void> {
    await this.workflowService.deleteTask(parseTaskId(taskId), user.id);
  }

  /** @throws  404 không thấy việc · 403 không đổi người được · 422 thiếu người, người không ở nhóm */
  @Put(TASK_ENDPOINTS.taskPeople)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  reassignTask(@Param('taskId') taskId: string, @CurrentUser() user: User, @Body(taskPeopleBody) people: TaskPeople): Promise<TaskDetail> {
    return this.workflowService.reassignTask(parseTaskId(taskId), user.id, people);
  }

  /** @throws  404 không thấy việc · 409 việc không còn Chờ duyệt · 403 không phải người thêm, không có quyền Duyệt và giao việc · 422 ô sai */
  @Put(TASK_ENDPOINTS.taskPlan)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  saveTaskPlan(@Param('taskId') taskId: string, @CurrentUser() user: User, @Body(taskPlanBody) plan: TaskPlan): Promise<TaskDetail> {
    return this.workflowService.saveTaskPlan(parseTaskId(taskId), user.id, plan);
  }

  /** @throws  404 không thấy việc · 409 việc không còn Chờ duyệt · 403 thiếu quyền Duyệt và giao việc · 422 ô sai */
  @Post(TASK_ENDPOINTS.approveTask)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  approveTask(@Param('taskId') taskId: string, @CurrentUser() user: User, @Body(taskPlanBody) plan: TaskPlan): Promise<TaskDetail> {
    return this.workflowService.approveTask(parseTaskId(taskId), user.id, plan);
  }

  /** @throws  404 không thấy việc · 409 không còn phần đó cần tiếp nhận · 422 body sai */
  @Post(TASK_ENDPOINTS.acceptTask)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  acceptTask(@Param('taskId') taskId: string, @CurrentUser() user: User, @Body(acceptTaskBody) { role }: AcceptTaskRequest): Promise<TaskDetail> {
    return this.workflowService.acceptTask(parseTaskId(taskId), user.id, role);
  }

  /** @throws  404 không thấy việc · 409 không còn phần việc cần báo xong */
  @Post(TASK_ENDPOINTS.finishTask)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  finishTask(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<TaskDetail> {
    return this.workflowService.finishTask(parseTaskId(taskId), user.id);
  }

  /** @throws  404 không thấy việc · 409 không phải người theo dõi, việc không Đang làm, còn người chưa báo xong */
  @Post(TASK_ENDPOINTS.completeTask)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  completeTask(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<TaskDetail> {
    return this.workflowService.completeTask(parseTaskId(taskId), user.id);
  }

  /**
   * Thêm báo cáo tiến độ (multipart: trường 'report' là JSON AddTaskReportRequest, các trường 'files' là tệp đính kèm).
   * @throws  404 không thấy việc · 409 không phải người theo dõi / người thực hiện, việc không Đã giao / Đang làm ·
   *          422 phần chữ sai, không có nội dung lẫn tệp, tệp sai định dạng, quá cỡ, quá số tệp
   */
  @Post(TASK_ENDPOINTS.taskReports)
  @HttpCode(200)
  @UseInterceptors(reportFilesInterceptor)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  addReport(
    @Param('taskId') taskId: string,
    @CurrentUser() user: User,
    @Body() body: Record<string, unknown> | undefined,
    @UploadedFiles() files: MulterFile[] | undefined,
  ): Promise<TaskDetail> {
    const { input, uploads } = readMultipartForm(body?.[TASK_REPORT_FORM_PARTS.report], files, AddTaskReportRequestSchema, TASK_REPORT_MESSAGES[422]);
    return this.workflowService.addReport(parseTaskId(taskId), user.id, input, uploads);
  }

  /** @throws  404 không thấy việc · 409 hết hạn đăng kí, không còn mở đăng kí, đã đăng kí */
  @Post(TASK_ENDPOINTS.taskRegistration)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  registerTask(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<TaskDetail> {
    return this.workflowService.registerTask(parseTaskId(taskId), user.id);
  }

  /** @throws  404 không thấy việc · 409 chưa đăng kí, hết hạn đăng kí, không còn mở đăng kí */
  @Delete(TASK_ENDPOINTS.taskRegistration)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  unregisterTask(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<TaskDetail> {
    return this.workflowService.unregisterTask(parseTaskId(taskId), user.id);
  }

  /** @throws  404 không thấy việc · 409 đã đọc / đã đăng kí, hết hạn đăng kí, không còn mở đăng kí */
  @Post(TASK_ENDPOINTS.taskRead)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  markTaskRead(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<TaskDetail> {
    return this.workflowService.markTaskRead(parseTaskId(taskId), user.id);
  }

  /** @throws  404 không thấy việc · 422 nhóm công việc không phải của mình */
  @Put(TASK_ENDPOINTS.taskMyWorkGroup)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskDetailSchema) })
  setMyWorkGroup(@Param('taskId') taskId: string, @CurrentUser() user: User, @Body(setMyWorkGroupBody) { workGroupId }: SetMyWorkGroupRequest): Promise<TaskDetail> {
    return this.workGroupsService.setMine(parseTaskId(taskId), user.id, workGroupId);
  }
}
