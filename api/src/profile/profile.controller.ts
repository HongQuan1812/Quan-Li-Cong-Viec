/* Nhóm API profile: hồ sơ Tôi của chính người đang đăng nhập. */
import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import {
  CreateProfileFieldRequestSchema,
  MyProfileSchema,
  PROFILE_ENDPOINTS,
  PROFILE_MESSAGES,
  ProfileCccdsResponseSchema,
  ProfileValueRequestSchema,
  SessionSchema,
  UpdateNameRequestSchema,
  UpdateProfileFieldRequestSchema,
  type CreateProfileFieldRequest,
  type MyProfile,
  type ProfileCccdsResponse,
  type ProfileValueRequest,
  type Session,
  type UpdateNameRequest,
  type UpdateProfileFieldRequest,
} from '@qlcv/shared';
import type { z } from 'zod';
import { AuthService } from '../auth/auth.service';
import { CurrentUser, RequireLogin } from '../auth/require-permission.decorator';
import { openApiSchemaOf } from '../common/swagger';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import type { User } from '../generated/prisma/client';
import { ProfileService } from './profile.service';

/**
 * Kiểm tra body theo schema của hợp đồng hồ sơ.
 * @param schema  schema của body
 * @returns       pipe: sai thì 422 với câu báo của ô đầu tiên bị sai
 */
const bodyOf = <Schema extends z.ZodType>(schema: Schema) => new ZodValidationPipe(schema, PROFILE_MESSAGES[422]);

@ApiTags('profile')
@Controller()
@RequireLogin()
export class ProfileController {
  /**
   * @param profileService  đọc, ghi hồ sơ
   * @param authService     dựng phiên mới sau khi đổi họ tên
   */
  constructor(
    private readonly profileService: ProfileService,
    private readonly authService: AuthService,
  ) {}

  /** @returns hồ sơ của mình, CCCD che */
  @Get(PROFILE_ENDPOINTS.me)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  me(@CurrentUser() user: User): Promise<MyProfile> {
    return this.profileService.findProfile(user.id);
  }

  /** @returns CCCD đầy đủ của mình theo id giá trị */
  @Get(PROFILE_ENDPOINTS.cccds)
  @ApiOkResponse({ schema: openApiSchemaOf(ProfileCccdsResponseSchema) })
  cccds(@CurrentUser() user: User): Promise<ProfileCccdsResponse> {
    return this.profileService.findCccds(user.id);
  }

  /**
   * Đổi họ tên của mình.
   * @returns  phiên mới (họ tên mới)
   * @throws   422 họ tên chưa đủ
   */
  @Put(PROFILE_ENDPOINTS.name)
  @ApiOkResponse({ schema: openApiSchemaOf(SessionSchema) })
  async updateName(@CurrentUser() user: User, @Body(bodyOf(UpdateNameRequestSchema)) nameInput: UpdateNameRequest): Promise<Session> {
    return this.authService.toSession(await this.profileService.updateName(user.id, nameInput.name));
  }

  /** @returns hồ sơ sau khi thêm trường · 422 tên trùng, giá trị đầu tiên sai */
  @Post(PROFILE_ENDPOINTS.fields)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  createField(@CurrentUser() user: User, @Body(bodyOf(CreateProfileFieldRequestSchema)) fieldInput: CreateProfileFieldRequest): Promise<MyProfile> {
    return this.profileService.createField(user.id, fieldInput);
  }

  /** @returns hồ sơ sau khi sửa trường · 404 · 422 trường cố định, đổi kiểu khi đã có giá trị, tên trùng */
  @Put(PROFILE_ENDPOINTS.field)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  updateField(
    @CurrentUser() user: User,
    @Param('fieldId') fieldId: string,
    @Body(bodyOf(UpdateProfileFieldRequestSchema)) fieldInput: UpdateProfileFieldRequest,
  ): Promise<MyProfile> {
    return this.profileService.updateField(user.id, fieldId, fieldInput);
  }

  /** @returns hồ sơ sau khi xóa trường · 404 · 422 trường cố định */
  @Delete(PROFILE_ENDPOINTS.field)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  deleteField(@CurrentUser() user: User, @Param('fieldId') fieldId: string): Promise<MyProfile> {
    return this.profileService.deleteField(user.id, fieldId);
  }

  /** @returns hồ sơ sau khi thêm giá trị · 404 · 422 giá trị sai theo kiểu */
  @Post(PROFILE_ENDPOINTS.fieldValues)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  addValue(
    @CurrentUser() user: User,
    @Param('fieldId') fieldId: string,
    @Body(bodyOf(ProfileValueRequestSchema)) valueInput: ProfileValueRequest,
  ): Promise<MyProfile> {
    return this.profileService.addValue(user.id, fieldId, valueInput);
  }

  /** @returns hồ sơ sau khi sửa giá trị · 404 · 422 giá trị sai theo kiểu */
  @Put(PROFILE_ENDPOINTS.value)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  updateValue(
    @CurrentUser() user: User,
    @Param('valueId') valueId: string,
    @Body(bodyOf(ProfileValueRequestSchema)) valueInput: ProfileValueRequest,
  ): Promise<MyProfile> {
    return this.profileService.updateValue(user.id, valueId, valueInput);
  }

  /** @returns hồ sơ sau khi xóa giá trị · 404 */
  @Delete(PROFILE_ENDPOINTS.value)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  deleteValue(@CurrentUser() user: User, @Param('valueId') valueId: string): Promise<MyProfile> {
    return this.profileService.deleteValue(user.id, valueId);
  }

  /** @returns hồ sơ sau khi đặt giá trị chính · 404 */
  @Post(PROFILE_ENDPOINTS.mainValue)
  @HttpCode(200)
  @ApiOkResponse({ schema: openApiSchemaOf(MyProfileSchema) })
  setMainValue(@CurrentUser() user: User, @Param('valueId') valueId: string): Promise<MyProfile> {
    return this.profileService.setMainValue(user.id, valueId);
  }
}
