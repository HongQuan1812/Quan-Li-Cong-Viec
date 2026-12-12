/* Quản lí tài khoản: danh sách phân trang (không có tài khoản đã xóa), CCCD đầy đủ, tạo, sửa. Xóa: AccountDeletionService. Chỉ làm việc với database; kiểm tra Admin nằm ở controller.
   SĐT, CCCD = giá trị đầu tiên (giá trị chính ★) của trường cố định ở hồ sơ Tôi. */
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
import { vietnamTimeSql } from '../common/sql-text';
import { toVietnamTime } from '../common/vietnam-time';
import { Prisma, type User } from '../generated/prisma/client';
import { createUser } from '../users/create-user';
import { setMainFixedValue } from '../users/fixed-profile-fields';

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
    where: Prisma.sql`u."deletedAt" IS NULL`,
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
      { key: 'joinedAt', type: 'datetime', value: vietnamTimeSql(Prisma.sql`u."createdAt"`), searchable: false },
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
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: this.fixedValueOf(user, 'phone'),
      maskedCccd: maskCccd(this.fixedValueOf(user, 'cccd')),
      joinedAt: toVietnamTime(user.createdAt),
      signedIn: user.completed,
    };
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
   * Chưa bổ sung thông tin: lần đầu đăng nhập, người được tạo xác nhận ở màn Bổ sung thông tin (như Cổng xử lí đơn, docs 10).
   * @param accountInput  dữ liệu đã kiểm tra (email chữ thường); cccd, phone rỗng = chưa có
   * @returns             tài khoản vừa tạo
   * @throws              409 email đã có tài khoản
   */
  async create(accountInput: CreateAccountRequest): Promise<Account> {
    if (await this.prisma.user.findUnique({ where: { email: accountInput.email } })) {
      throw new ApiException(409, ACCOUNT_MESSAGES.emailTaken);
    }

    // Ghi; hai người tạo cùng lúc thì ràng buộc duy nhất của database chặn người đến sau
    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        const userId = await createUser(transaction, { ...accountInput, completed: false });
        return transaction.user.findUniqueOrThrow({ where: { id: userId }, include: WITH_FIXED_VALUES });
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
      if (!current || current.deletedAt) throw new ApiException(404, ACCOUNT_MESSAGES[404]);
      const lockReason = accountInput.role !== current.role ? accountRoleLockReason(editor.id, userId) : null;
      if (lockReason) throw new ApiException(422, lockReason);

      // Họ tên, vai trò; SĐT, CCCD là giá trị chính của trường cố định
      await transaction.user.update({ where: { id: userId }, data: { name: accountInput.name, role: accountInput.role } });
      await setMainFixedValue(transaction, userId, 'phone', accountInput.phone);
      await setMainFixedValue(transaction, userId, 'cccd', accountInput.cccd);

      const updated = await transaction.user.findUniqueOrThrow({ where: { id: userId }, include: WITH_FIXED_VALUES });
      return this.toAccount(updated);
    });
  }
}
