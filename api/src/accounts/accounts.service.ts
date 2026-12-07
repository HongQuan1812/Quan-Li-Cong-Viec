/* Quản lí tài khoản: danh sách phân trang, CCCD đầy đủ, tạo, sửa. Chỉ làm việc với database; kiểm tra Admin nằm ở controller.
   SĐT, CCCD = giá trị đầu tiên (giá trị chính ★) của trường cố định ở hồ sơ Tôi. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  ACCOUNT_LIST_DEFAULT_SORTING,
  ACCOUNT_MESSAGES,
  APP_ROLE_IDS,
  APP_ROLE_LABEL,
  accountRoleLockReason,
  maskCccd,
  type Account,
  type AccountCccdsResponse,
  type AccountsResponse,
  type CreateAccountRequest,
  type FixedProfileFieldKey,
  type ListQuery,
  type UpdateAccountRequest,
} from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
import { findListPage, sortByIds, sqlCase, type ListSource } from '../common/list-page';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../common/prisma.service';
import { Prisma, type User } from '../generated/prisma/client';
import { createPersonalTeam } from '../teams/personal-team';
import { fixedProfileFieldsInput } from '../users/fixed-profile-fields';

/** Đọc người dùng kèm giá trị chính của hai trường cố định. */
const WITH_FIXED_VALUES = {
  profileFields: {
    where: { fixedKey: { not: null } },
    include: { values: { orderBy: { position: 'asc' }, take: 1 } },
  },
} satisfies Prisma.UserInclude;
type UserWithFixedValues = Prisma.UserGetPayload<{ include: typeof WITH_FIXED_VALUES }>;

/**
 * Giá trị chính của một trường cố định, đọc trong SQL (như WITH_FIXED_VALUES).
 * @param fixedKey  'phone' | 'cccd'
 * @returns         biểu thức chữ; chưa có: NULL
 */
const fixedValueSql = (fixedKey: FixedProfileFieldKey) => Prisma.sql`(
  SELECT v.value FROM "ProfileField" f JOIN "ProfileValue" v ON v."fieldId" = f.id
  WHERE f."userId" = u.id AND f."fixedKey" = ${fixedKey} ORDER BY v.position LIMIT 1)`;

/** Bảng tài khoản (cột theo ACCOUNT_LIST_FIELDS của shared): SĐT hiện như formatPhone, CCCD che như maskCccd nhưng tìm được theo số đầy đủ. */
const ACCOUNT_LIST_SOURCE: ListSource = (() => {
  const phone = fixedValueSql('phone');
  const cccd = fixedValueSql('cccd');
  return {
    from: Prisma.sql`"User" u`,
    id: Prisma.sql`u.id`,
    fields: [
      { key: 'name', type: 'text', value: Prisma.sql`u.name` },
      { key: 'email', type: 'text', value: Prisma.sql`u.email` },
      {
        key: 'role',
        type: 'select',
        value: Prisma.sql`u.role`,
        label: sqlCase(Prisma.sql`u.role`, APP_ROLE_LABEL),
        order: sqlCase(Prisma.sql`u.role`, Object.fromEntries(APP_ROLE_IDS.map((roleId, index) => [roleId, index]))),
      },
      {
        key: 'phone',
        type: 'text',
        value: Prisma.sql`regexp_replace(regexp_replace(${phone}, ${String.raw`^(\d{4})(\d{3})(\d{3})$`}, ${String.raw`\1 \2 \3`}), ${String.raw`^(\d{3})(\d{4})(\d{4})$`}, ${String.raw`\1 \2 \3`})`,
      },
      { key: 'cccd', type: 'text', value: Prisma.sql`(SELECT CASE WHEN c = '' THEN NULL ELSE repeat('•', greatest(0, length(c) - 4)) || right(c, 4) END FROM (SELECT ${cccd} AS c) AS cccd)` },
    ],
    extraSearch: [cccd],
    defaultSorting: ACCOUNT_LIST_DEFAULT_SORTING,
    tieBreak: Prisma.sql`u.id`,
  };
})();

@Injectable()
export class AccountsService {
  /** @param prisma  kết nối database */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Giá trị chính của một trường cố định.
   * @param user      người dùng kèm trường cố định
   * @param fixedKey  'phone' | 'cccd'
   * @returns         giá trị; chưa có thì null
   */
  private fixedValueOf(user: UserWithFixedValues, fixedKey: FixedProfileFieldKey): string | null {
    return user.profileFields.find((field) => field.fixedKey === fixedKey)?.values[0]?.value ?? null;
  }

  /**
   * Dựng một dòng của bảng tài khoản.
   * @param user  người dùng kèm trường cố định
   * @returns     dòng bảng (CCCD che)
   */
  private toAccount(user: UserWithFixedValues): Account {
    return { id: user.id, name: user.name, email: user.email, role: user.role, phone: this.fixedValueOf(user, 'phone'), maskedCccd: maskCccd(this.fixedValueOf(user, 'cccd')) };
  }

  /**
   * Lấy một trang tài khoản. Tìm được theo số CCCD đầy đủ dù bảng chỉ hiện CCCD che.
   * @param listQuery  trang, số dòng, chữ tìm, sắp xếp, lọc
   * @returns          theo AccountsResponseSchema
   */
  async findPage(listQuery: ListQuery): Promise<AccountsResponse> {
    const { ids, ...pageMeta } = await findListPage<string>(this.prisma, ACCOUNT_LIST_SOURCE, listQuery);
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, include: WITH_FIXED_VALUES });
    return { accounts: sortByIds(ids, users, (user) => user.id).map((user) => this.toAccount(user)), ...pageMeta };
  }


  /**
   * CCCD đầy đủ của các tài khoản được hỏi.
   * @param userIds  id các tài khoản
   * @returns        CCCD theo id; tài khoản chưa có CCCD thì không có mặt
   */
  async findCccds(userIds: readonly string[]): Promise<AccountCccdsResponse> {
    const users = await this.prisma.user.findMany({ where: { id: { in: [...userIds] } }, include: WITH_FIXED_VALUES });
    const cccds = users.flatMap((user) => {
      const cccd = this.fixedValueOf(user, 'cccd');
      return cccd ? [[user.id, cccd] as const] : [];
    });
    return { cccds: Object.fromEntries(cccds) };
  }

  /**
   * Tạo tài khoản mới, kèm hai trường cố định của hồ sơ (SĐT, CCCD nếu có nhập) và nhóm cá nhân.
   * @param accountInput  dữ liệu đã kiểm tra (email chữ thường); cccd, phone rỗng = chưa có
   * @returns             tài khoản vừa tạo
   * @throws              409 email đã có tài khoản
   */
  async create(accountInput: CreateAccountRequest): Promise<Account> {
    if (await this.prisma.user.findUnique({ where: { email: accountInput.email } })) {
      throw new ApiException(409, ACCOUNT_MESSAGES.emailTaken);
    }

    // Ghi; hai người tạo cùng lúc thì ràng buộc duy nhất của database chặn người đến sau
    const userId = `tk-${randomUUID()}`;
    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        const createdUser = await transaction.user.create({
          data: {
            id: userId,
            email: accountInput.email,
            name: accountInput.name,
            role: accountInput.role,
            profileFields: { create: fixedProfileFieldsInput(userId, { phone: accountInput.phone, cccd: accountInput.cccd }) },
          },
          include: WITH_FIXED_VALUES,
        });
        await createPersonalTeam(transaction, userId);
        return createdUser;
      });
      return this.toAccount(user);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ApiException(409, ACCOUNT_MESSAGES.emailTaken);
      throw error;
    }
  }

  /**
   * Sửa họ tên, CCCD, SĐT, vai trò của một tài khoản. Email giữ nguyên.
   * @param userId        id tài khoản cần sửa
   * @param accountInput  dữ liệu đã kiểm tra
   * @param editor        người đang sửa: không đổi được vai trò của chính mình (nên luôn còn ít nhất một Admin)
   * @returns             tài khoản sau khi sửa
   * @throws              404 không có tài khoản · 422 đổi vai trò của mình
   */
  async update(userId: string, accountInput: UpdateAccountRequest, editor: User): Promise<Account> {
    return this.prisma.$transaction(async (transaction) => {
      // Có tài khoản; đổi vai trò thì kiểm luật
      const current = await transaction.user.findUnique({ where: { id: userId } });
      if (!current) throw new ApiException(404, ACCOUNT_MESSAGES[404]);
      const lockReason = accountInput.role !== current.role ? accountRoleLockReason(editor.id, userId) : null;
      if (lockReason) throw new ApiException(422, lockReason);

      // Họ tên, vai trò; SĐT, CCCD là giá trị chính của trường cố định
      await transaction.user.update({ where: { id: userId }, data: { name: accountInput.name, role: accountInput.role } });
      await this.setMainFixedValue(transaction, userId, 'phone', accountInput.phone);
      await this.setMainFixedValue(transaction, userId, 'cccd', accountInput.cccd);

      const updated = await transaction.user.findUniqueOrThrow({ where: { id: userId }, include: WITH_FIXED_VALUES });
      return this.toAccount(updated);
    });
  }

  /**
   * Ghi giá trị chính của một trường cố định: có giá trị chính thì sửa, chưa có thì thêm; xóa trống thì bỏ giá trị chính,
   * giá trị kế tiếp (nếu có) thành giá trị chính.
   * Giá trị đang cung cấp cho nhóm thì không bỏ (docs 08).
   * @param transaction  transaction đang chạy
   * @param userId       id tài khoản
   * @param fixedKey     'phone' | 'cccd'
   * @param newValue     giá trị mới đã chuẩn hóa; '' = xóa
   */
  private async setMainFixedValue(
    transaction: Prisma.TransactionClient,
    userId: string,
    fixedKey: FixedProfileFieldKey,
    newValue: string,
  ): Promise<void> {
    // Trường cố định (tài khoản cũ thiếu thì tạo), giá trị chính hiện tại
    const existingField = await transaction.profileField.findUnique({ where: { userId_fixedKey: { userId, fixedKey } } });
    const field =
      existingField ??
      (await transaction.profileField.create({
        data: { ...fixedProfileFieldsInput(userId).find((fieldInput) => fieldInput.fixedKey === fixedKey)!, user: { connect: { id: userId } } },
      }));
    const fieldId = field.id;
    const mainValue = await transaction.profileValue.findFirst({ where: { fieldId }, orderBy: { position: 'asc' } });

    // Sửa, thêm, hoặc bỏ
    if (newValue && mainValue) {
      if (mainValue.value !== newValue) await transaction.profileValue.update({ where: { id: mainValue.id }, data: { value: newValue } });
    } else if (newValue) {
      await transaction.profileValue.create({ data: { id: `v-${randomUUID()}`, fieldId, value: newValue, position: 0 } });
    } else if (mainValue && !(await transaction.memberInfo.count({ where: { profileValueId: mainValue.id } }))) {
      await transaction.profileValue.delete({ where: { id: mainValue.id } });
      await transaction.profileValue.updateMany({ where: { fieldId }, data: { position: { decrement: 1 } } });
    }
  }
}
