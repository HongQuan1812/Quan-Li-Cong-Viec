/* Nhóm API accounts: Quản lí tài khoản (danh sách, CCCD đầy đủ, tạo, sửa, xóa). Chỉ Admin. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query } from '@nestjs/common';
import { ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  ACCOUNT_ENDPOINTS,
  ACCOUNT_LIST_FIELDS,
  ACCOUNT_MESSAGES,
  AccountCccdsResponseSchema,
  AccountSchema,
  AccountsResponseSchema,
  COMMON_MESSAGES,
  CreateAccountRequestSchema,
  UpdateAccountRequestSchema,
  parseUserIdsParam,
  type Account,
  type AccountCccdsResponse,
  type AccountsResponse,
  type CreateAccountRequest,
  type UpdateAccountRequest,
} from '@qlcv/shared';
import { CurrentUser, RequireAdmin } from '../auth/require-permission.decorator';
import { ApiException } from '../common/api-exception';
import { readListQuery } from '../common/list-page';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { AccountDeletionService } from './account-deletion.service';
import { AccountsService } from './accounts.service';

@ApiTags('accounts')
@Controller()
@RequireAdmin(ACCOUNT_MESSAGES[403])
export class AccountsController {
  /**
   * @param accountsService  đọc, ghi tài khoản trong database
   * @param accountDeletion  xóa tài khoản
   */
  constructor(
    private readonly accountsService: AccountsService,
    private readonly accountDeletion: AccountDeletionService,
  ) {}

  /**
   * @returns  một trang tài khoản, CCCD che nhưng tìm được theo số đầy đủ
   * @throws   422 tham số trang sai
   */
  @Get(ACCOUNT_ENDPOINTS.list)
  @ApiOkResponse({ schema: openApiSchemaOf(AccountsResponseSchema) })
  list(@Query() queryParams: Record<string, string | undefined>): Promise<AccountsResponse> {
    return this.accountsService.findPage(readListQuery(queryParams, ACCOUNT_LIST_FIELDS));
  }

  /**
   * Đặt trước /accounts/:userId để 'cccds' không bị hiểu là id.
   * @returns  CCCD đầy đủ của các tài khoản được hỏi
   * @throws   422 danh sách userIds sai
   */
  @Get(ACCOUNT_ENDPOINTS.cccds)
  @ApiOkResponse({ schema: openApiSchemaOf(AccountCccdsResponseSchema) })
  cccds(@Query('userIds') userIdsParam: string | undefined): Promise<AccountCccdsResponse> {
    const userIds = parseUserIdsParam(userIdsParam);
    if (!userIds) throw new ApiException(422, COMMON_MESSAGES.userIds);
    return this.accountsService.findCccds(userIds);
  }

  /**
   * Tạo tài khoản mới.
   * @returns  tài khoản vừa tạo (201)
   * @throws   422 body sai · 409 email đã có tài khoản
   */
  @Post(ACCOUNT_ENDPOINTS.list)
  @ApiCreatedResponse({ schema: openApiSchemaOf(AccountSchema) })
  create(@Body(new ZodValidationPipe(CreateAccountRequestSchema, ACCOUNT_MESSAGES[422])) accountInput: CreateAccountRequest): Promise<Account> {
    return this.accountsService.create(accountInput);
  }

  /**
   * Sửa họ tên, CCCD, SĐT, vai trò.
   * @param editor        người đang sửa
   * @param userId        id tài khoản cần sửa
   * @param accountInput  dữ liệu đã kiểm tra
   * @returns             tài khoản sau khi sửa
   * @throws              422 body sai, tự đổi vai trò · 404 không có tài khoản
   */
  @Put(ACCOUNT_ENDPOINTS.account)
  @ApiOkResponse({ schema: openApiSchemaOf(AccountSchema) })
  update(
    @CurrentUser() editor: User,
    @Param('userId') userId: string,
    @Body(new ZodValidationPipe(UpdateAccountRequestSchema, ACCOUNT_MESSAGES[422])) accountInput: UpdateAccountRequest,
  ): Promise<Account> {
    return this.accountsService.update(userId, accountInput, editor);
  }

  /**
   * Xóa tài khoản (docs 08, mục Xóa tài khoản).
   * @param editor  Admin đang xóa
   * @param userId  tài khoản bị xóa
   * @throws        404 không có tài khoản · 422 tài khoản của mình
   */
  @Delete(ACCOUNT_ENDPOINTS.account)
  @HttpCode(204)
  @ApiNoContentResponse()
  async remove(@CurrentUser() editor: User, @Param('userId') userId: string): Promise<void> {
    await this.accountDeletion.deleteAccount(userId, editor.id);
  }
}
