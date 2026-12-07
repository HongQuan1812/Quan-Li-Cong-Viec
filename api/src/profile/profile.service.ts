/* Hồ sơ Tôi của chính người đang đăng nhập: đọc, đổi họ tên, thêm / sửa / xóa trường và giá trị, đặt giá trị chính.
   Chỉ làm việc với database và luật của shared/; trường / giá trị không thuộc người gọi thì coi như không có (404).
   Mỗi giá trị kèm các nhóm đang dùng (thông tin thành viên Từ trang Tôi); xóa giá trị / trường thì câu trả lời của nhóm xóa theo (nhóm thành thiếu). */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  PROFILE_FIELD_MESSAGES,
  PROFILE_MESSAGES,
  isSameProfileFieldName,
  maskCccd,
  normalizeProfileValue,
  profileValueError,
  type CreateProfileFieldRequest,
  type FixedProfileFieldKey,
  type MyProfile,
  type ProfileCccdsResponse,
  type ProfileValueRequest,
  type UpdateProfileFieldRequest,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { Prisma, ProfileField, User } from '../generated/prisma/client';

/** Đọc trường kèm giá trị theo thứ tự. */
const WITH_VALUES = { values: { orderBy: { position: 'asc' } } } satisfies Prisma.ProfileFieldInclude;

/**
 * Đọc trường kèm giá trị theo thứ tự, mỗi giá trị kèm các nhóm mình đang ở đang dùng nó (nhóm cũ trước).
 * @param userId  id người dùng
 * @returns       include của Prisma
 */
const withValuesAndUses = (userId: string) =>
  ({
    values: {
      orderBy: { position: 'asc' },
      include: {
        memberInfos: {
          where: { team: { members: { some: { userId } } } },
          select: { team: { select: { id: true, name: true } }, field: { select: { label: true } } },
          orderBy: { team: { createdAt: 'asc' } },
        },
      },
    },
  }) satisfies Prisma.ProfileFieldInclude;

@Injectable()
export class ProfileService {
  /** @param prisma  kết nối database */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Hồ sơ của một người: các trường theo thứ tự, CCCD che.
   * @param userId  id người dùng
   * @returns       theo MyProfileSchema
   */
  async findProfile(userId: string): Promise<MyProfile> {
    const fields = await this.prisma.profileField.findMany({ where: { userId }, orderBy: { position: 'asc' }, include: withValuesAndUses(userId) });
    return {
      fields: fields.map((field) => ({
        id: field.id,
        fixedKey: field.fixedKey as FixedProfileFieldKey | null,
        label: field.label,
        kind: field.kind,
        values: field.values.map((value) => {
          const masked = field.fixedKey === 'cccd';
          return {
            id: value.id,
            value: masked ? maskCccd(value.value)! : value.value,
            note: value.note,
            masked,
            usedBy: value.memberInfos.map((use) => ({ teamId: use.team.id, teamName: use.team.name, fieldLabel: use.field.label })),
          };
        }),
      })),
    };
  }

  /**
   * CCCD đầy đủ của mình.
   * @param userId  id người dùng
   * @returns       số CCCD theo id giá trị
   */
  async findCccds(userId: string): Promise<ProfileCccdsResponse> {
    const values = await this.prisma.profileValue.findMany({ where: { field: { userId, fixedKey: 'cccd' } } });
    return { values: Object.fromEntries(values.map((value) => [value.id, value.value])) };
  }

  /**
   * Đổi họ tên.
   * @param userId  id người dùng
   * @param name    họ tên đã kiểm tra
   * @returns       người dùng sau khi đổi
   */
  updateName(userId: string, name: string): Promise<User> {
    return this.prisma.user.update({ where: { id: userId }, data: { name } });
  }

  /**
   * Thêm trường, kèm giá trị đầu tiên nếu có.
   * @param userId      id người dùng
   * @param fieldInput  tên, kiểu, giá trị đầu tiên đã kiểm tra dạng
   * @returns           hồ sơ sau khi thêm
   * @throws            422 tên trùng trường đã có, giá trị đầu tiên sai theo kiểu
   */
  async createField(userId: string, fieldInput: CreateProfileFieldRequest): Promise<MyProfile> {
    // Tên không trùng; giá trị đầu tiên (nếu có) đúng theo kiểu
    const fields = await this.prisma.profileField.findMany({ where: { userId } });
    this.assertLabelFree(fields, fieldInput.label);
    const firstValue = normalizeProfileValue(fieldInput.kind, fieldInput.firstValue ?? '');
    if (firstValue) this.assertValueValid({ kind: fieldInput.kind, fixedKey: null }, firstValue);

    // Ghi ở cuối hồ sơ
    const position = Math.max(-1, ...fields.map((field) => field.position)) + 1;
    await this.prisma.profileField.create({
      data: {
        id: `f-${randomUUID()}`,
        userId,
        label: fieldInput.label,
        kind: fieldInput.kind,
        position,
        values: firstValue ? { create: [{ id: `v-${randomUUID()}`, value: firstValue, position: 0 }] } : undefined,
      },
    });
    return this.findProfile(userId);
  }

  /**
   * Đổi tên, kiểu của trường. Trường cố định không đổi được; trường đã có giá trị không đổi kiểu được.
   * @param userId      id người dùng
   * @param fieldId     id trường
   * @param fieldInput  tên, kiểu đã kiểm tra dạng
   * @returns           hồ sơ sau khi sửa
   * @throws            404 không có trường · 422 trường cố định, đổi kiểu khi đã có giá trị, tên trùng
   */
  async updateField(userId: string, fieldId: string, fieldInput: UpdateProfileFieldRequest): Promise<MyProfile> {
    const field = await this.findOwnedField(userId, fieldId);
    if (field.fixedKey && (field.label !== fieldInput.label || field.kind !== fieldInput.kind)) {
      throw new ApiException(422, PROFILE_FIELD_MESSAGES.fixedField);
    }
    if (field.kind !== fieldInput.kind && field.values.length > 0) throw new ApiException(422, PROFILE_FIELD_MESSAGES.kindLocked);
    const otherFields = await this.prisma.profileField.findMany({ where: { userId, id: { not: fieldId } } });
    this.assertLabelFree(otherFields, fieldInput.label);

    await this.prisma.profileField.update({ where: { id: fieldId }, data: { label: fieldInput.label, kind: fieldInput.kind } });
    return this.findProfile(userId);
  }

  /**
   * Xóa trường cùng mọi giá trị. Trường cố định không xóa được. Nhóm đang dùng giá trị của trường này thì nhóm thành thiếu.
   * @param userId   id người dùng
   * @param fieldId  id trường
   * @returns        hồ sơ sau khi xóa
   * @throws         404 không có trường · 422 trường cố định
   */
  async deleteField(userId: string, fieldId: string): Promise<MyProfile> {
    const field = await this.findOwnedField(userId, fieldId);
    if (field.fixedKey) throw new ApiException(422, PROFILE_FIELD_MESSAGES.fixedField);
    await this.prisma.profileField.delete({ where: { id: fieldId } });
    return this.findProfile(userId);
  }

  /**
   * Thêm giá trị vào cuối một trường.
   * @param userId      id người dùng
   * @param fieldId     id trường
   * @param valueInput  giá trị, nhãn
   * @returns           hồ sơ sau khi thêm
   * @throws            404 không có trường · 422 giá trị sai theo kiểu
   */
  async addValue(userId: string, fieldId: string, valueInput: ProfileValueRequest): Promise<MyProfile> {
    const field = await this.findOwnedField(userId, fieldId);
    const value = normalizeProfileValue(field.kind, valueInput.value);
    this.assertValueValid(field, value);
    await this.prisma.profileValue.create({
      data: { id: `v-${randomUUID()}`, fieldId, value, note: valueInput.note ?? '', position: field.values.length },
    });
    return this.findProfile(userId);
  }

  /**
   * Sửa giá trị, nhãn.
   * @param userId      id người dùng
   * @param valueId     id giá trị
   * @param valueInput  giá trị, nhãn
   * @returns           hồ sơ sau khi sửa
   * @throws            404 không có giá trị · 422 giá trị sai theo kiểu
   */
  async updateValue(userId: string, valueId: string, valueInput: ProfileValueRequest): Promise<MyProfile> {
    const { field } = await this.findOwnedValue(userId, valueId);
    const value = normalizeProfileValue(field.kind, valueInput.value);
    this.assertValueValid(field, value);
    await this.prisma.profileValue.update({ where: { id: valueId }, data: { value, note: valueInput.note ?? '' } });
    return this.findProfile(userId);
  }

  /**
   * Xóa giá trị; các giá trị sau dồn lên (xóa giá trị chính thì giá trị kế tiếp thành giá trị chính). Nhóm đang dùng giá trị này thì nhóm thành thiếu.
   * @param userId   id người dùng
   * @param valueId  id giá trị
   * @returns        hồ sơ sau khi xóa
   * @throws         404 không có giá trị
   */
  async deleteValue(userId: string, valueId: string): Promise<MyProfile> {
    const { field, value } = await this.findOwnedValue(userId, valueId);
    await this.prisma.$transaction([
      this.prisma.profileValue.delete({ where: { id: valueId } }),
      this.prisma.profileValue.updateMany({ where: { fieldId: field.id, position: { gt: value.position } }, data: { position: { decrement: 1 } } }),
    ]);
    return this.findProfile(userId);
  }

  /**
   * Đặt giá trị chính ★: đưa giá trị lên đầu trường, các giá trị khác giữ thứ tự.
   * @param userId   id người dùng
   * @param valueId  id giá trị
   * @returns        hồ sơ sau khi đổi
   * @throws         404 không có giá trị
   */
  async setMainValue(userId: string, valueId: string): Promise<MyProfile> {
    const { field } = await this.findOwnedValue(userId, valueId);
    const reordered = [field.values.find((value) => value.id === valueId)!, ...field.values.filter((value) => value.id !== valueId)];
    await this.prisma.$transaction(
      reordered.map((value, position) => this.prisma.profileValue.update({ where: { id: value.id }, data: { position } })),
    );
    return this.findProfile(userId);
  }

  /**
   * Tìm trường của chính người gọi.
   * @param userId   id người dùng
   * @param fieldId  id trường
   * @returns        trường kèm giá trị
   * @throws         404 không có, hoặc của người khác
   */
  private async findOwnedField(userId: string, fieldId: string) {
    const field = await this.prisma.profileField.findFirst({ where: { id: fieldId, userId }, include: WITH_VALUES });
    if (!field) throw new ApiException(404, PROFILE_MESSAGES[404]);
    return field;
  }

  /**
   * Tìm giá trị của chính người gọi.
   * @param userId   id người dùng
   * @param valueId  id giá trị
   * @returns        giá trị và trường của nó (kèm mọi giá trị của trường)
   * @throws         404 không có, hoặc của người khác
   */
  private async findOwnedValue(userId: string, valueId: string) {
    const value = await this.prisma.profileValue.findFirst({ where: { id: valueId, field: { userId } }, include: { field: { include: WITH_VALUES } } });
    if (!value) throw new ApiException(404, PROFILE_MESSAGES[404]);
    return { value, field: value.field };
  }

  /**
   * Tên trường chưa trùng (cùng ý) với trường nào trong danh sách.
   * @param fields  các trường cần so
   * @param label   tên mới
   * @throws        422 trùng
   */
  private assertLabelFree(fields: readonly ProfileField[], label: string): void {
    if (fields.some((field) => isSameProfileFieldName(field.label, label))) throw new ApiException(422, PROFILE_FIELD_MESSAGES.duplicateLabel);
  }

  /**
   * Giá trị (đã chuẩn hóa) đúng theo kiểu của trường.
   * @param field  kiểu, trường cố định
   * @param value  giá trị
   * @throws       422 kèm câu lỗi theo kiểu
   */
  private assertValueValid(field: Pick<ProfileField, 'kind' | 'fixedKey'>, value: string): void {
    const error = profileValueError({ kind: field.kind, fixedKey: field.fixedKey as FixedProfileFieldKey | null }, value);
    if (error) throw new ApiException(422, error);
  }
}
