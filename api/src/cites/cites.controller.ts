/* Nhóm API Đoạn trích (docs 06, mục Đoạn trích, Trình Preview): đoạn trích trong một tệp, thêm vào việc, sửa chữ, xóa.
   Đoạn trích lưu ở bảng TaskCite. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CITE_ENDPOINTS,
  CITE_MESSAGES,
  CiteSchema,
  CreateCiteRequestSchema,
  EditCiteRequestSchema,
  FileCitesResponseSchema,
  SaveTaskCitesRequestSchema,
  TaskCitesResponseSchema,
  type Cite,
  type CreateCiteRequest,
  type EditCiteRequest,
  type FileCitesResponse,
  type SaveTaskCitesRequest,
  type TaskCitesResponse,
} from '@qlcv/shared';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { parseTaskId } from '../tasks/tasks.controller';
import { CitesService } from './cites.service';

/** Kiểm body thêm đoạn trích. */
const createCiteBody = new ZodValidationPipe(CreateCiteRequestSchema, CITE_MESSAGES[422]);

/** Kiểm body lưu đoạn trích của form việc. */
const saveTaskCitesBody = new ZodValidationPipe(SaveTaskCitesRequestSchema, CITE_MESSAGES[422]);

/** Kiểm body sửa chữ đoạn trích. */
const editCiteBody = new ZodValidationPipe(EditCiteRequestSchema, CITE_MESSAGES[422]);

@ApiTags('cites')
@Controller()
@RequireLogin()
export class CitesController {
  /** @param citesService  đọc, thêm, sửa, xóa đoạn trích */
  constructor(private readonly citesService: CitesService) {}

  /** @throws  404 không xem được tệp, việc, nhóm, tổ hợp; tệp không thuộc tổ hợp · 422 taskId sai */
  @Get(CITE_ENDPOINTS.file)
  @ApiOkResponse({ schema: openApiSchemaOf(FileCitesResponseSchema) })
  fileCites(
    @Param('fileId') fileId: string,
    @Query('taskId') taskId: string | undefined,
    @Query('teamId') teamId: string | undefined,
    @Query('groupId') groupId: string | undefined,
    @CurrentUser() user: User,
  ): Promise<FileCitesResponse> {
    return this.citesService.fileCites(fileId, user.id, taskId ? parseTaskId(taskId) : null, teamId || null, groupId || null);
  }

  /** @throws  404 không thấy việc · 422 taskId sai */
  @Get(CITE_ENDPOINTS.task)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskCitesResponseSchema) })
  taskCites(@Param('taskId') taskId: string, @CurrentUser() user: User): Promise<TaskCitesResponse> {
    return this.citesService.taskCites(parseTaskId(taskId), user.id);
  }

  /** @throws  404 không thấy việc · 403 không sửa được đoạn trích · 422 tệp không thuộc nguồn của việc, vị trí sai */
  @Put(CITE_ENDPOINTS.task)
  @ApiOkResponse({ schema: openApiSchemaOf(TaskCitesResponseSchema) })
  saveTaskCites(@Param('taskId') taskId: string, @Body(saveTaskCitesBody) saveRequest: SaveTaskCitesRequest, @CurrentUser() user: User): Promise<TaskCitesResponse> {
    return this.citesService.saveTaskCites(parseTaskId(taskId), user.id, saveRequest);
  }

  /** @throws  404 không thấy việc · 403 không sửa được đoạn trích · 422 tệp, vị trí không dùng được */
  @Post(CITE_ENDPOINTS.task)
  @ApiCreatedResponse({ schema: openApiSchemaOf(CiteSchema) })
  addCite(@Param('taskId') taskId: string, @Body(createCiteBody) citeRequest: CreateCiteRequest, @CurrentUser() user: User): Promise<Cite> {
    return this.citesService.addCite(parseTaskId(taskId), user.id, citeRequest);
  }

  /** @throws  404 không có đoạn trích · 403 không sửa được */
  @Put(CITE_ENDPOINTS.cite)
  @ApiOkResponse({ schema: openApiSchemaOf(CiteSchema) })
  editCite(@Param('citeId') citeId: string, @Body(editCiteBody) editRequest: EditCiteRequest, @CurrentUser() user: User): Promise<Cite> {
    return this.citesService.editCite(citeId, user.id, editRequest.text);
  }

  /** @throws  404 không có đoạn trích · 403 không xóa được */
  @Delete(CITE_ENDPOINTS.cite)
  @HttpCode(204)
  @ApiNoContentResponse()
  async removeCite(@Param('citeId') citeId: string, @CurrentUser() user: User): Promise<void> {
    await this.citesService.removeCite(citeId, user.id);
  }
}
